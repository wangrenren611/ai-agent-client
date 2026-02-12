use serde::Deserialize;
use std::collections::{HashMap, HashSet};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;
use tokio::sync::oneshot;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LlmChatCompletionRequest {
    request_id: String,
    base_url: String,
    api_key: String,
    endpoint_path: Option<String>,
    timeout_ms: Option<u64>,
    body: serde_json::Value,
}

struct LlmCancelRegistry {
    active_requests: HashMap<String, oneshot::Sender<()>>,
    cancelled_requests: HashSet<String>,
}

fn llm_cancel_registry() -> &'static Mutex<LlmCancelRegistry> {
    static REGISTRY: OnceLock<Mutex<LlmCancelRegistry>> = OnceLock::new();
    REGISTRY.get_or_init(|| {
        Mutex::new(LlmCancelRegistry {
            active_requests: HashMap::new(),
            cancelled_requests: HashSet::new(),
        })
    })
}

fn register_llm_request(request_id: &str, sender: oneshot::Sender<()>) -> bool {
    let mut registry = llm_cancel_registry().lock().expect("llm cancel registry poisoned");
    if registry.cancelled_requests.remove(request_id) {
        return true;
    }
    registry
        .active_requests
        .insert(request_id.to_string(), sender);
    false
}

fn finish_llm_request(request_id: &str) {
    let mut registry = llm_cancel_registry().lock().expect("llm cancel registry poisoned");
    registry.active_requests.remove(request_id);
    registry.cancelled_requests.remove(request_id);
}

fn cancel_llm_request_internal(request_id: &str) -> bool {
    let mut registry = llm_cancel_registry().lock().expect("llm cancel registry poisoned");
    if let Some(sender) = registry.active_requests.remove(request_id) {
        let _ = sender.send(());
        return true;
    }
    registry.cancelled_requests.insert(request_id.to_string());
    false
}

#[tauri::command]
pub async fn llm_chat_completion(
    request: LlmChatCompletionRequest,
) -> Result<serde_json::Value, String> {
    let request_id = request.request_id.trim().to_string();
    let base_url = request.base_url.trim();
    let api_key = request.api_key.trim();
    if request_id.is_empty() {
        return Err("requestId cannot be empty.".to_string());
    }
    if base_url.is_empty() {
        return Err("baseURL cannot be empty.".to_string());
    }
    if api_key.is_empty() {
        return Err("apiKey cannot be empty.".to_string());
    }

    let endpoint_path = request
        .endpoint_path
        .as_deref()
        .unwrap_or("/chat/completions");
    let endpoint = format!(
        "{}{}",
        base_url.trim_end_matches('/'),
        if endpoint_path.starts_with('/') {
            endpoint_path.to_string()
        } else {
            format!("/{}", endpoint_path)
        }
    );

    let timeout_ms = request.timeout_ms.unwrap_or(120_000).clamp(5_000, 600_000);
    let client = reqwest::Client::builder()
        .timeout(Duration::from_millis(timeout_ms))
        .build()
        .map_err(|error| format!("Failed to build HTTP client: {error}"))?;

    let (cancel_tx, mut cancel_rx) = oneshot::channel::<()>();
    if register_llm_request(&request_id, cancel_tx) {
        return Err("aborted".to_string());
    }

    let request_future = async {
        let response = client
            .post(endpoint)
            .header("Authorization", format!("Bearer {api_key}"))
            .header("Content-Type", "application/json")
            .json(&request.body)
            .send()
            .await
            .map_err(|error| format!("LLM request failed: {error}"))?;

        let status = response.status();
        let text = response
            .text()
            .await
            .map_err(|error| format!("Failed to read LLM response body: {error}"))?;

        if !status.is_success() {
            return Err(format!(
                "LLM API error {}: {}",
                status.as_u16(),
                crate::trim_output(text, 4_000)
            ));
        }

        serde_json::from_str::<serde_json::Value>(&text)
            .map_err(|error| format!("Failed to parse LLM response JSON: {error}"))
    };

    let result = tokio::select! {
        _ = &mut cancel_rx => Err("aborted".to_string()),
        response = request_future => response,
    };

    finish_llm_request(&request_id);
    result
}

#[tauri::command]
pub fn cancel_llm_request(request_id: String) -> bool {
    let request_id = request_id.trim();
    if request_id.is_empty() {
        return false;
    }
    cancel_llm_request_internal(request_id)
}

