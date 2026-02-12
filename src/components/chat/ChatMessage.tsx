import { ModifiedFilesCard } from "@/components/message/ModifiedFilesCard";
import { MarkdownMessageCard } from "@/components/message/MarkdownMessageCard";
import { TodoListCard } from "@/components/message/TodoListCard";
import { ToolListCard } from "@/components/message/ToolListCard";
import { UserMessageCard } from "@/components/message/UserMessageCard";
import type { ChatMessage as ChatMessageType } from "@/types/chat";

interface ChatMessageProps {
  message: ChatMessageType;
}

const INTERNAL_TOOL_NAMES = new Set(["workspace.scan"]);
const INTERNAL_TODO_IDS = new Set(["todo-analyze", "todo-execute", "todo-answer"]);

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";

  if (isUser) {
    return (
      <article className="flex justify-end">
        <UserMessageCard content={message.content} timestamp={message.timestamp} />
      </article>
    );
  }

  const markdownContent = message.markdown || message.content;
  const visibleTools = (message.tools ?? []).filter((tool) => !INTERNAL_TOOL_NAMES.has(tool.name));
  const todos = message.todos ?? [];
  const onlyInternalTodos = todos.length > 0 && todos.every((todo) => INTERNAL_TODO_IDS.has(todo.id));
  const visibleTodos = onlyInternalTodos ? [] : todos;

  return (
    <article className="space-y-2.5">
      <div>
        <MarkdownMessageCard content={markdownContent} timestamp={message.timestamp} />
      </div>

      <ToolListCard tools={visibleTools} />
      <TodoListCard todos={visibleTodos} />
      <ModifiedFilesCard files={message.modifiedFiles ?? []} />
    </article>
  );
}
