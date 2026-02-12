import {
  listWorkspaceEntries,
  readWorkspaceTarget,
  runWorkspaceCommand,
  writeWorkspaceFile,
} from "@/lib/agent-tools";
import { getProviderModel } from "@/lib/provider-config";
import type {
  AgentExecutionContext,
  AgentRunCommandResult,
  AgentRuntimeSnapshot,
} from "@/types/agent";
import type { ModifiedFileEntry, TodoEntry } from "@/types/chat";

export const MAX_QUERY_LENGTH = 100_000;
export const MAX_STEPS = 8;

export type LlmRole = "system" | "user" | "assistant" | "tool";

export interface LlmToolCall {
  id: string;
  type: string;
  function: {
    name: string;
    arguments: string;
  };
}

export interface LlmMessage {
  role: LlmRole;
  content: string;
  tool_call_id?: string;
  tool_calls?: LlmToolCall[];
}

export interface LlmResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
      tool_calls?: LlmToolCall[];
    };
    finish_reason?: string | null;
  }>;
}

export const AGENT_TOOLS = [
  {
    type: "function",
    function: {
      name: "workspace_list",
      description: "List files and directories in current workspace.",
      parameters: {
        type: "object",
        properties: {
          maxDepth: { type: "integer", minimum: 1, maximum: 8 },
          maxEntries: { type: "integer", minimum: 50, maximum: 3000 },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "workspace_read",
      description: "Read a file or directory from workspace by path.",
      parameters: {
        type: "object",
        required: ["path"],
        properties: {
          path: { type: "string" },
          maxBytes: { type: "integer", minimum: 256, maximum: 64000 },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "workspace_write",
      description: "Write text content into a workspace file.",
      parameters: {
        type: "object",
        required: ["path", "content"],
        properties: {
          path: { type: "string" },
          content: { type: "string" },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "workspace_run",
      description: "Run a shell command in workspace root directory.",
      parameters: {
        type: "object",
        required: ["command"],
        properties: {
          command: { type: "string" },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "todo_update",
      description: "Replace the current todo list rendered in UI.",
      parameters: {
        type: "object",
        required: ["items"],
        properties: {
          items: {
            type: "array",
            items: {
              type: "object",
              required: ["text", "status"],
              properties: {
                text: { type: "string" },
                status: {
                  type: "string",
                  enum: ["todo", "doing", "done"],
                },
              },
              additionalProperties: false,
            },
          },
        },
        additionalProperties: false,
      },
    },
  },
];

export function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function normalizePath(path: string): string {
  return path.trim().replace(/\\/g, "/");
}

export function toRelativePath(path: string, workingDirectory: string): string {
  const normalizedPath = normalizePath(path);
  const root = normalizePath(workingDirectory).replace(/\/+$/, "");
  if (!root || !normalizedPath.startsWith(root)) {
    return normalizedPath;
  }
  const suffix = normalizedPath.slice(root.length);
  return suffix ? `/${suffix.replace(/^\/+/, "")}` : "/";
}

export function truncateText(text: string, maxLength = 1800): string {
  if (text.length <= maxLength) {
    return text;
  }
  return `${text.slice(0, maxLength)}\n...（已截断）`;
}

export function safeParseJson(value: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(value);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return {};
  }
  return {};
}

function toInt(value: unknown, fallback: number, min: number, max: number): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, Math.floor(number)));
}

export function createSystemPrompt(
  context: AgentExecutionContext,
  workspaceSummary: string,
): string {
  return [
    "You are a practical coding agent in a desktop client.",
    "You may call tools to inspect files, run commands, write files, and manage todos.",
    "Always prefer tool calls before making uncertain claims.",
    "When task requires filesystem data, call workspace_read or workspace_list first.",
    "When proposing code changes, include concise rationale and next steps.",
    "",
    `Working directory: ${context.workingDirectory}`,
    `Selected model label: ${context.selectedModelLabel ?? context.modelId}`,
    `Enabled MCP: ${context.enabledMcps.join(", ") || "none"}`,
    `Enabled Skill: ${context.enabledSkills.join(", ") || "none"}`,
    workspaceSummary,
  ].join("\n");
}

export async function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    throw new Error("aborted");
  }
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    if (!signal) {
      return;
    }
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new Error("aborted"));
      },
      { once: true },
    );
  });
}

export function assertNotAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new Error("aborted");
  }
}

export function buildDefaultTodos(): TodoEntry[] {
  return [
    { id: "todo-analyze", text: "理解任务目标", status: "doing" },
    { id: "todo-execute", text: "调用工具并执行", status: "todo" },
    { id: "todo-answer", text: "组织最终回复", status: "todo" },
  ];
}

export function updateTodoStatus(
  todos: TodoEntry[],
  id: string,
  status: TodoEntry["status"],
): TodoEntry[] {
  return todos.map((item) => (item.id === id ? { ...item, status } : item));
}

function upsertModifiedFile(files: ModifiedFileEntry[], nextFile: ModifiedFileEntry): ModifiedFileEntry[] {
  const index = files.findIndex((item) => item.path === nextFile.path);
  if (index < 0) {
    return [...files, nextFile];
  }
  return files.map((item, idx) => (idx === index ? nextFile : item));
}

export function resolveProviderConnection(context: AgentExecutionContext): {
  modelName: string;
  apiKey: string;
  baseURL: string;
  endpointPath: string;
  providerName: string;
} {
  const model = getProviderModel(context.modelId);
  const providerCredential = context.providerCredentials[model.provider] ?? {};
  const apiKey = providerCredential.apiKey?.trim();
  if (!apiKey) {
    throw new Error(`请在系统设置中配置 ${model.provider} 的 API Key。`);
  }
  return {
    modelName: model.model,
    apiKey,
    baseURL: (providerCredential.baseURL || model.baseURL).trim(),
    endpointPath: (providerCredential.endpointPath || model.endpointPath).trim(),
    providerName: model.provider,
  };
}

export async function executeRuntimeToolCall(
  toolName: string,
  args: Record<string, unknown>,
  context: AgentExecutionContext,
  snapshot: AgentRuntimeSnapshot,
): Promise<{
  summary: string;
  payload: unknown;
  todos?: TodoEntry[];
  fileUpdated?: boolean;
}> {
  if (toolName === "workspace_list") {
    const maxDepth = toInt(args.maxDepth, 4, 1, 8);
    const maxEntries = toInt(args.maxEntries, 600, 50, 3000);
    const entries = await listWorkspaceEntries(context.workingDirectory, maxDepth, maxEntries);
    return {
      summary: `列出 ${entries.length} 项`,
      payload: {
        count: entries.length,
        entries: entries.slice(0, 120).map((entry) => ({
          path: toRelativePath(entry.path, context.workingDirectory),
          isDirectory: entry.isDirectory,
        })),
      },
    };
  }

  if (toolName === "workspace_read") {
    const path = typeof args.path === "string" ? args.path : "";
    if (!path) {
      throw new Error("workspace_read: missing path");
    }
    const maxBytes = toInt(args.maxBytes, 14000, 256, 64000);
    const result = await readWorkspaceTarget(context.workingDirectory, path, maxBytes);
    return {
      summary: result.isDirectory ? "读取目录" : "读取文件",
      payload: result.isDirectory
        ? {
            path: toRelativePath(result.path, context.workingDirectory),
            isDirectory: true,
            children: result.children?.slice(0, 120) ?? [],
          }
        : {
            path: toRelativePath(result.path, context.workingDirectory),
            isDirectory: false,
            content: truncateText(result.content ?? "", 5000),
            truncated: result.truncated ?? false,
          },
    };
  }

  if (toolName === "workspace_write") {
    const path = typeof args.path === "string" ? args.path : "";
    const content = typeof args.content === "string" ? args.content : "";
    if (!path) {
      throw new Error("workspace_write: missing path");
    }
    const result = await writeWorkspaceFile(context.workingDirectory, path, content);
    snapshot.modifiedFiles = upsertModifiedFile(snapshot.modifiedFiles, {
      path: toRelativePath(result.path, context.workingDirectory),
      changeType: result.changeType,
      summary: `写入 ${result.bytesWritten} bytes`,
    });
    return {
      summary: `${result.changeType} ${toRelativePath(result.path, context.workingDirectory)}`,
      payload: result,
      fileUpdated: true,
    };
  }

  if (toolName === "workspace_run") {
    const command = typeof args.command === "string" ? args.command : "";
    if (!command) {
      throw new Error("workspace_run: missing command");
    }
    const result: AgentRunCommandResult = await runWorkspaceCommand(context.workingDirectory, command);
    return {
      summary: `命令 exit=${result.exitCode}`,
      payload: {
        ...result,
        stdout: truncateText(result.stdout, 5000),
        stderr: truncateText(result.stderr, 2500),
      },
    };
  }

  if (toolName === "todo_update") {
    const items = Array.isArray(args.items) ? args.items : [];
    const nextTodos: TodoEntry[] = items
      .filter((item): item is { text: string; status: TodoEntry["status"] } => {
        if (!item || typeof item !== "object") {
          return false;
        }
        const candidate = item as { text?: unknown; status?: unknown };
        return (
          typeof candidate.text === "string" &&
          (candidate.status === "todo" || candidate.status === "doing" || candidate.status === "done")
        );
      })
      .slice(0, 20)
      .map((item, index) => ({
        id: `todo-llm-${index + 1}`,
        text: item.text,
        status: item.status,
      }));
    snapshot.todos = nextTodos;
    return {
      summary: `更新 ${nextTodos.length} 条待办`,
      payload: { count: nextTodos.length },
      todos: nextTodos,
    };
  }

  throw new Error(`Unknown tool: ${toolName}`);
}
