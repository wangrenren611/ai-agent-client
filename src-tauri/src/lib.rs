use serde::Serialize;
use std::collections::VecDeque;
use std::path::{Component, Path, PathBuf};
use std::process::Command;
use std::time::Instant;

mod llm_proxy;

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct WorkspaceEntry {
    path: String,
    is_directory: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ReadWorkspaceTargetResult {
    path: String,
    is_directory: bool,
    content: Option<String>,
    children: Option<Vec<String>>,
    truncated: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct WriteWorkspaceFileResult {
    path: String,
    change_type: String,
    bytes_written: usize,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct RunWorkspaceCommandResult {
    command: String,
    stdout: String,
    stderr: String,
    exit_code: i32,
    success: bool,
    duration_ms: u64,
}


fn should_skip_dir(path: &Path) -> bool {
    matches!(
        path.file_name().and_then(|name| name.to_str()),
        Some(".git" | "node_modules" | "target" | "dist" | ".turbo" | ".next")
    )
}

fn canonical_workspace_root(root_path: &str) -> Result<PathBuf, String> {
    let root = PathBuf::from(root_path);
    if !root.exists() {
        return Err("Working directory does not exist.".to_string());
    }
    if !root.is_dir() {
        return Err("Working directory must be a folder.".to_string());
    }
    root.canonicalize()
        .map_err(|error| format!("Failed to resolve working directory: {error}"))
}

fn has_parent_dir_component(path: &Path) -> bool {
    path.components()
        .any(|component| matches!(component, Component::ParentDir))
}

fn resolve_workspace_target(
    root: &Path,
    target_path: &str,
    allow_nonexistent: bool,
) -> Result<PathBuf, String> {
    let raw = target_path.trim().trim_matches('"');
    if raw.is_empty() {
        return Err("Target path cannot be empty.".to_string());
    }

    let root_str = root.to_string_lossy().to_string();
    let raw_path = PathBuf::from(raw);

    // 兼容 "@/src" 这类以 "/" 开头但应视为工作区相对路径的输入。
    let candidate = if raw.starts_with('/') && !raw.starts_with(&root_str) {
        root.join(raw.trim_start_matches('/'))
    } else if raw_path.is_absolute() {
        raw_path
    } else {
        root.join(raw)
    };

    if !allow_nonexistent {
        let canonical = candidate
            .canonicalize()
            .map_err(|error| format!("Path does not exist or is inaccessible: {error}"))?;
        if !canonical.starts_with(root) {
            return Err("Target path is outside of working directory.".to_string());
        }
        return Ok(canonical);
    }

    if candidate.exists() {
        let canonical = candidate
            .canonicalize()
            .map_err(|error| format!("Path is inaccessible: {error}"))?;
        if !canonical.starts_with(root) {
            return Err("Target path is outside of working directory.".to_string());
        }
        return Ok(canonical);
    }

    let relative = candidate
        .strip_prefix(root)
        .map_err(|_| "Target path is outside of working directory.".to_string())?;
    if has_parent_dir_component(relative) {
        return Err("Target path cannot escape working directory.".to_string());
    }

    let parent = candidate
        .parent()
        .ok_or_else(|| "Target path has no parent directory.".to_string())?;
    let canonical_parent = parent
        .canonicalize()
        .map_err(|error| format!("Parent directory does not exist: {error}"))?;
    if !canonical_parent.starts_with(root) {
        return Err("Target path is outside of working directory.".to_string());
    }

    let file_name = candidate
        .file_name()
        .ok_or_else(|| "Target path is invalid.".to_string())?;
    Ok(canonical_parent.join(file_name))
}

pub(crate) fn trim_output(text: String, max_chars: usize) -> String {
    if text.chars().count() <= max_chars {
        return text;
    }
    let mut trimmed = String::new();
    for (index, ch) in text.chars().enumerate() {
        if index >= max_chars {
            break;
        }
        trimmed.push(ch);
    }
    format!("{trimmed}\n... (truncated)")
}

fn list_directory_children(path: &Path, max_children: usize) -> Vec<String> {
    let mut children = Vec::new();
    let read_dir = match std::fs::read_dir(path) {
        Ok(dir) => dir,
        Err(_) => return children,
    };

    for child in read_dir.flatten() {
        if children.len() >= max_children {
            break;
        }

        let child_path = child.path();
        let mut name = child
            .file_name()
            .to_string_lossy()
            .to_string();
        if child_path.is_dir() {
            name.push('/');
        }
        children.push(name);
    }

    children.sort();
    children
}

#[tauri::command]
fn list_workspace_entries(
    root_path: String,
    max_depth: Option<usize>,
    max_entries: Option<usize>,
) -> Result<Vec<WorkspaceEntry>, String> {
    let root = PathBuf::from(&root_path);
    if !root.exists() {
        return Err("Working directory does not exist.".to_string());
    }
    if !root.is_dir() {
        return Err("Working directory must be a folder.".to_string());
    }

    let depth_limit = max_depth.unwrap_or(5);
    let entry_limit = max_entries.unwrap_or(1400);

    let mut queue = VecDeque::new();
    let mut entries = Vec::new();
    queue.push_back((root, 0usize));

    while let Some((current_dir, depth)) = queue.pop_front() {
        if entries.len() >= entry_limit {
            break;
        }

        let read_dir = match std::fs::read_dir(&current_dir) {
            Ok(dir) => dir,
            Err(_) => continue,
        };

        for child in read_dir.flatten() {
            if entries.len() >= entry_limit {
                break;
            }

            let path = child.path();
            let metadata = match child.metadata() {
                Ok(metadata) => metadata,
                Err(_) => continue,
            };

            if !(metadata.is_dir() || metadata.is_file()) {
                continue;
            }

            entries.push(WorkspaceEntry {
                path: path.to_string_lossy().to_string(),
                is_directory: metadata.is_dir(),
            });

            if metadata.is_dir() && depth < depth_limit && !should_skip_dir(&path) {
                queue.push_back((path, depth + 1));
            }
        }
    }

    Ok(entries)
}

#[tauri::command]
fn read_workspace_target(
    root_path: String,
    target_path: String,
    max_bytes: Option<usize>,
) -> Result<ReadWorkspaceTargetResult, String> {
    let root = canonical_workspace_root(&root_path)?;
    let target = resolve_workspace_target(&root, &target_path, false)?;
    let metadata = std::fs::metadata(&target)
        .map_err(|error| format!("Failed to read metadata: {error}"))?;

    if metadata.is_dir() {
        return Ok(ReadWorkspaceTargetResult {
            path: target.to_string_lossy().to_string(),
            is_directory: true,
            content: None,
            children: Some(list_directory_children(&target, 80)),
            truncated: false,
        });
    }

    if !metadata.is_file() {
        return Err("Target is neither a file nor a directory.".to_string());
    }

    let bytes = std::fs::read(&target).map_err(|error| format!("Failed to read file: {error}"))?;
    let limit = max_bytes.unwrap_or(16_000);
    let truncated = bytes.len() > limit;
    let slice = if truncated { &bytes[..limit] } else { &bytes };

    Ok(ReadWorkspaceTargetResult {
        path: target.to_string_lossy().to_string(),
        is_directory: false,
        content: Some(String::from_utf8_lossy(slice).to_string()),
        children: None,
        truncated,
    })
}

#[tauri::command]
fn write_workspace_file(
    root_path: String,
    target_path: String,
    content: String,
) -> Result<WriteWorkspaceFileResult, String> {
    let root = canonical_workspace_root(&root_path)?;
    let target = resolve_workspace_target(&root, &target_path, true)?;
    let existed = target.exists();

    if existed && target.is_dir() {
        return Err("Target path points to a directory.".to_string());
    }

    if let Some(parent) = target.parent() {
        std::fs::create_dir_all(parent)
            .map_err(|error| format!("Failed to create parent directories: {error}"))?;
    }

    std::fs::write(&target, content.as_bytes())
        .map_err(|error| format!("Failed to write file: {error}"))?;

    Ok(WriteWorkspaceFileResult {
        path: target.to_string_lossy().to_string(),
        change_type: if existed {
            "modified".to_string()
        } else {
            "created".to_string()
        },
        bytes_written: content.as_bytes().len(),
    })
}

#[tauri::command]
fn run_workspace_command(
    root_path: String,
    command: String,
) -> Result<RunWorkspaceCommandResult, String> {
    let root = canonical_workspace_root(&root_path)?;
    let command_text = command.trim();
    if command_text.is_empty() {
        return Err("Command cannot be empty.".to_string());
    }

    let start = Instant::now();
    #[cfg(target_os = "windows")]
    let output = {
        let mut process = Command::new("cmd");
        process.arg("/C").arg(command_text).current_dir(&root);
        process.output()
    };
    #[cfg(not(target_os = "windows"))]
    let output = {
        let mut process = Command::new("sh");
        process.arg("-lc").arg(command_text).current_dir(&root);
        process.output()
    };

    let output = output.map_err(|error| format!("Failed to execute command: {error}"))?;
    let duration_ms = start.elapsed().as_millis() as u64;
    let stdout = trim_output(String::from_utf8_lossy(&output.stdout).to_string(), 24_000);
    let stderr = trim_output(String::from_utf8_lossy(&output.stderr).to_string(), 12_000);
    let exit_code = output
        .status
        .code()
        .unwrap_or(if output.status.success() { 0 } else { -1 });

    Ok(RunWorkspaceCommandResult {
        command: command_text.to_string(),
        stdout,
        stderr,
        exit_code,
        success: output.status.success(),
        duration_ms,
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            greet,
            list_workspace_entries,
            read_workspace_target,
            write_workspace_file,
            run_workspace_command,
            llm_proxy::llm_chat_completion,
            llm_proxy::cancel_llm_request
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
