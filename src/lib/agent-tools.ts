import { invoke, isTauri } from "@tauri-apps/api/core";
import { formatRuntimeError } from "@/lib/error-utils";
import type {
  LlmChatCompletionPayload,
  AgentReadTargetResult,
  AgentRunCommandResult,
  AgentWriteFileResult,
} from "@/types/agent";

export interface WorkspaceEntry {
  path: string;
  isDirectory: boolean;
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, "/");
}

function toWorkspaceRelative(path: string, root: string): string {
  const normalizedPath = normalizePath(path);
  const normalizedRoot = normalizePath(root).replace(/\/+$/, "");
  if (!normalizedRoot || !normalizedPath.startsWith(normalizedRoot)) {
    return normalizedPath;
  }
  const suffix = normalizedPath.slice(normalizedRoot.length);
  return suffix ? `/${suffix.replace(/^\/+/, "")}` : "/";
}

export async function listWorkspaceEntries(
  rootPath: string,
  maxDepth = 5,
  maxEntries = 1600,
): Promise<WorkspaceEntry[]> {
  if (!rootPath) {
    return [];
  }

  if (!isTauri()) {
    return [];
  }
  try {
    return await invoke<WorkspaceEntry[]>("list_workspace_entries", {
      rootPath,
      maxDepth,
      maxEntries,
    });
  } catch (error) {
    throw new Error(formatRuntimeError(error, "list_workspace_entries invoke failed"));
  }
}

export async function readWorkspaceTarget(
  rootPath: string,
  targetPath: string,
  maxBytes = 16000,
): Promise<AgentReadTargetResult> {
  if (!rootPath || !targetPath) {
    throw new Error("Missing rootPath or targetPath.");
  }

  if (!isTauri()) {
    return {
      path: targetPath,
      isDirectory: false,
      content: "当前为 Web 预览模式，文件读取仅在 Tauri 桌面端可用。",
      truncated: false,
    };
  }

  try {
    return await invoke<AgentReadTargetResult>("read_workspace_target", {
      rootPath,
      targetPath,
      maxBytes,
    });
  } catch (error) {
    throw new Error(formatRuntimeError(error, "read_workspace_target invoke failed"));
  }
}

export async function writeWorkspaceFile(
  rootPath: string,
  targetPath: string,
  content: string,
): Promise<AgentWriteFileResult> {
  if (!rootPath || !targetPath) {
    throw new Error("Missing rootPath or targetPath.");
  }

  if (!isTauri()) {
    const bytes = new TextEncoder().encode(content).length;
    return {
      path: targetPath,
      changeType: "modified",
      bytesWritten: bytes,
    };
  }

  try {
    return await invoke<AgentWriteFileResult>("write_workspace_file", {
      rootPath,
      targetPath,
      content,
    });
  } catch (error) {
    throw new Error(formatRuntimeError(error, "write_workspace_file invoke failed"));
  }
}

export async function runWorkspaceCommand(
  rootPath: string,
  command: string,
): Promise<AgentRunCommandResult> {
  if (!rootPath || !command.trim()) {
    throw new Error("Missing rootPath or command.");
  }

  if (!isTauri()) {
    return {
      command,
      stdout: "当前为 Web 预览模式，命令执行仅在 Tauri 桌面端可用。",
      stderr: "",
      exitCode: 0,
      success: true,
      durationMs: 0,
    };
  }

  try {
    return await invoke<AgentRunCommandResult>("run_workspace_command", {
      rootPath,
      command,
    });
  } catch (error) {
    throw new Error(formatRuntimeError(error, "run_workspace_command invoke failed"));
  }
}

export async function llmChatCompletion<T = Record<string, unknown>>(
  payload: LlmChatCompletionPayload,
  signal?: AbortSignal,
): Promise<T> {
  if (!payload.requestId || !payload.baseURL || !payload.apiKey) {
    throw new Error("Missing baseURL or apiKey.");
  }

  if (!isTauri()) {
    const response = await fetch(
      `${payload.baseURL.replace(/\/+$/, "")}${payload.endpointPath || "/chat/completions"}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${payload.apiKey}`,
        },
        body: JSON.stringify(payload.body),
        signal,
      },
    );

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`LLM request failed (${response.status}): ${text.slice(0, 800)}`);
    }

    return response.json() as Promise<T>;
  }
  let aborted = false;
  const onAbort = () => {
    aborted = true;
    void invoke<boolean>("cancel_llm_request", { requestId: payload.requestId });
  };

  if (signal?.aborted) {
    onAbort();
    throw new Error("aborted");
  }

  signal?.addEventListener("abort", onAbort, { once: true });

  try {
    const tauriRequest = {
      ...payload,
      // Rust side expects `baseUrl` (camelCase of `base_url`), not `baseURL`.
      baseUrl: payload.baseURL,
    };
    const result = await invoke<T>("llm_chat_completion", { request: tauriRequest });
    if (aborted || signal?.aborted) {
      throw new Error("aborted");
    }
    return result;
  } catch (error) {
    if (aborted || signal?.aborted) {
      throw new Error("aborted");
    }
    throw new Error(formatRuntimeError(error, "llm_chat_completion invoke failed"));
  } finally {
    signal?.removeEventListener("abort", onAbort);
  }
}

export function summarizeEntriesForPrompt(
  entries: WorkspaceEntry[],
  workingDirectory: string,
  limit = 16,
): string {
  if (entries.length === 0) {
    return "未读取到工作区文件索引。";
  }

  const sample = entries
    .slice(0, limit)
    .map((item) => {
      const prefix = item.isDirectory ? "[dir]" : "[file]";
      return `${prefix} ${toWorkspaceRelative(item.path, workingDirectory)}`;
    })
    .join("\n");

  return `工作区索引 ${entries.length} 项，样例：\n${sample}`;
}
