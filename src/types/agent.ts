import type { FileChangeType, ModifiedFileEntry, TodoEntry, ToolExecution } from "@/types/chat";

export type AgentRuntimeStatus =
  | "idle"
  | "thinking"
  | "running"
  | "completed"
  | "failed"
  | "aborted";

export interface AgentExecutionContext {
  sessionId: string;
  workingDirectory: string;
  task: string;
  modelId: string;
  temperature: number;
  maxTokens: number;
  providerCredentials: Record<
    string,
    {
      apiKey?: string;
      baseURL?: string;
      endpointPath?: string;
    }
  >;
  selectedModelLabel?: string;
  enabledMcps: string[];
  enabledSkills: string[];
  signal?: AbortSignal;
}

export interface AgentToolLog {
  id: string;
  name: string;
  summary?: string;
  status: ToolExecution["status"];
  durationMs?: number;
}

export interface AgentRuntimeSnapshot {
  status: AgentRuntimeStatus;
  text: string;
  tools: ToolExecution[];
  todos: TodoEntry[];
  modifiedFiles: ModifiedFileEntry[];
}

export interface AgentStatusEvent {
  type: "status";
  status: AgentRuntimeStatus;
  message: string;
}

export interface AgentTextStartEvent {
  type: "text-start";
}

export interface AgentTextDeltaEvent {
  type: "text-delta";
  delta: string;
}

export interface AgentTextCompleteEvent {
  type: "text-complete";
  content: string;
}

export interface AgentToolEvent {
  type: "tool-update";
  tool: AgentToolLog;
}

export interface AgentTodoEvent {
  type: "todos-update";
  todos: TodoEntry[];
}

export interface AgentFilesEvent {
  type: "files-update";
  files: ModifiedFileEntry[];
}

export interface AgentErrorEvent {
  type: "error";
  message: string;
}

export type AgentRuntimeEvent =
  | AgentStatusEvent
  | AgentTextStartEvent
  | AgentTextDeltaEvent
  | AgentTextCompleteEvent
  | AgentToolEvent
  | AgentTodoEvent
  | AgentFilesEvent
  | AgentErrorEvent;

export type AgentRuntimeCallback = (event: AgentRuntimeEvent) => void;

export interface AgentReadTargetResult {
  path: string;
  isDirectory: boolean;
  content?: string;
  children?: string[];
  truncated?: boolean;
}

export interface AgentWriteFileResult {
  path: string;
  changeType: FileChangeType;
  bytesWritten: number;
}

export interface AgentRunCommandResult {
  command: string;
  stdout: string;
  stderr: string;
  exitCode: number;
  success: boolean;
  durationMs: number;
}

export interface LlmChatCompletionPayload {
  requestId: string;
  baseURL: string;
  apiKey: string;
  endpointPath?: string;
  timeoutMs?: number;
  body: Record<string, unknown>;
}
