export type MessageRole = "user" | "agent";

export type ToolStatus = "pending" | "running" | "success" | "failed";

export type TodoStatus = "todo" | "doing" | "done";

export type FileChangeType = "created" | "modified" | "deleted";

export interface ToolExecution {
  id: string;
  name: string;
  status: ToolStatus;
  summary?: string;
  durationMs?: number;
}

export interface TodoEntry {
  id: string;
  text: string;
  status: TodoStatus;
}

export interface ModifiedFileEntry {
  path: string;
  changeType: FileChangeType;
  summary?: string;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: string;
  markdown?: string;
  tools?: ToolExecution[];
  todos?: TodoEntry[];
  modifiedFiles?: ModifiedFileEntry[];
}

export interface ConversationItem {
  id: string;
  title: string;
  preview: string;
  updatedAt: string;
  unreadCount?: number;
  messages: ChatMessage[];
}
