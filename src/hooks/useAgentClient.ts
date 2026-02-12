import { useEffect, useMemo, useRef, useState } from "react";
import { UniversalAgentRuntime } from "@/lib/agent-runtime";
import { formatRuntimeError } from "@/lib/error-utils";
import { mockConversations } from "@/data/mockConversations";
import type { AgentRuntimeStatus } from "@/types/agent";
import type { ConversationItem, ChatMessage, ToolExecution } from "@/types/chat";

const STORAGE_KEY = "agent-conversations-store-v1";
const ACTIVE_KEY = "agent-active-conversation-id-v1";

interface PersistedConversationStore {
  conversations: ConversationItem[];
  activeConversationId: string;
}

interface SendMessageInput {
  conversationId: string;
  content: string;
  workingDirectory: string;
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
}

function createEmptyConversation(): ConversationItem {
  return {
    id: createId("session"),
    title: "新会话",
    preview: "等待任务输入",
    updatedAt: toUpdatedAt(),
    messages: [],
  };
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function formatTime(date = new Date()): string {
  return date.toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function toUpdatedAt(date = new Date()): string {
  return `今天 ${formatTime(date)}`;
}

function getInitialStore(): PersistedConversationStore {
  if (typeof window === "undefined") {
    return {
      conversations: mockConversations,
      activeConversationId: mockConversations[0]?.id ?? "",
    };
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return {
      conversations: mockConversations,
      activeConversationId: window.localStorage.getItem(ACTIVE_KEY) ?? mockConversations[0]?.id ?? "",
    };
  }

  try {
    const parsed = JSON.parse(raw) as Partial<PersistedConversationStore>;
    const sourceConversations = Array.isArray(parsed.conversations) ? parsed.conversations : mockConversations;
    const conversations =
      sourceConversations.length > 0 ? sourceConversations : [createEmptyConversation()];
    const activeConversationId =
      typeof parsed.activeConversationId === "string" && parsed.activeConversationId
        ? parsed.activeConversationId
        : conversations[0]?.id ?? "";

    return { conversations, activeConversationId };
  } catch {
    return {
      conversations: mockConversations,
      activeConversationId: mockConversations[0]?.id ?? "",
    };
  }
}

function moveConversationToTop(conversations: ConversationItem[], conversationId: string): ConversationItem[] {
  const current = conversations.find((item) => item.id === conversationId);
  if (!current) {
    return conversations;
  }
  return [current, ...conversations.filter((item) => item.id !== conversationId)];
}

function upsertTool(tools: ToolExecution[] | undefined, nextTool: ToolExecution): ToolExecution[] {
  const list = tools ?? [];
  const index = list.findIndex((item) => item.id === nextTool.id);
  if (index < 0) {
    return [...list, nextTool];
  }

  return list.map((item, idx) => (idx === index ? { ...item, ...nextTool } : item));
}

export function useAgentClient() {
  const initial = useMemo(() => getInitialStore(), []);
  const [conversations, setConversations] = useState<ConversationItem[]>(initial.conversations);
  const [activeConversationId, setActiveConversationId] = useState<string>(initial.activeConversationId);
  const [statusByConversation, setStatusByConversation] = useState<Record<string, AgentRuntimeStatus>>({});
  const [statusMessageByConversation, setStatusMessageByConversation] = useState<Record<string, string>>({});
  const runtimeRef = useRef(new UniversalAgentRuntime());
  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());

  useEffect(() => {
    const payload: PersistedConversationStore = { conversations, activeConversationId };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }, [activeConversationId, conversations]);

  useEffect(() => {
    window.localStorage.setItem(ACTIVE_KEY, activeConversationId);
  }, [activeConversationId]);

  const activeConversation = useMemo(
    () =>
      conversations.find((conversation) => conversation.id === activeConversationId) ?? conversations[0],
    [activeConversationId, conversations],
  );

  const createConversation = () => {
    const next = createEmptyConversation();
    const id = next.id;

    setConversations((prev) => [next, ...prev]);
    setActiveConversationId(id);
    setStatusByConversation((prev) => ({ ...prev, [id]: "idle" }));
    setStatusMessageByConversation((prev) => ({ ...prev, [id]: "等待任务输入" }));
    return id;
  };

  const selectConversation = (conversationId: string) => {
    setActiveConversationId(conversationId);
    setConversations((prev) =>
      prev.map((item) => (item.id === conversationId ? { ...item, unreadCount: undefined } : item)),
    );
  };

  const abortConversationRun = (conversationId: string) => {
    const controller = abortControllersRef.current.get(conversationId);
    if (!controller) {
      return;
    }
    controller.abort();
    abortControllersRef.current.delete(conversationId);
    setStatusByConversation((prev) => ({ ...prev, [conversationId]: "aborted" }));
    setStatusMessageByConversation((prev) => ({ ...prev, [conversationId]: "任务已取消" }));
  };

  const sendMessage = async ({
    conversationId,
    content,
    workingDirectory,
    modelId,
    temperature,
    maxTokens,
    providerCredentials,
    selectedModelLabel,
    enabledMcps,
    enabledSkills,
  }: SendMessageInput) => {
    const conversation = conversations.find((item) => item.id === conversationId);
    const targetConversationId = conversation ? conversationId : createConversation();
    const runningStatus = statusByConversation[targetConversationId];
    if (runningStatus === "running" || runningStatus === "thinking") {
      return;
    }

    const text = content.trim();
    if (!text) {
      return;
    }

    const userMessage: ChatMessage = {
      id: createId("m-user"),
      role: "user",
      content: text,
      timestamp: formatTime(),
    };
    const agentMessageId = createId("m-agent");
    const agentMessage: ChatMessage = {
      id: agentMessageId,
      role: "agent",
      content: "",
      markdown: "",
      timestamp: formatTime(),
      tools: [],
      todos: [],
      modifiedFiles: [],
    };

    setConversations((prev) => {
      let found = false;
      const updated = prev.map((item) => {
        if (item.id !== targetConversationId) {
          return item;
        }
        found = true;
        const derivedTitle =
          item.messages.length === 0 && item.title === "新会话"
            ? text.slice(0, 22)
            : item.title;
        return {
          ...item,
          title: derivedTitle,
          preview: "Agent 正在执行...",
          updatedAt: toUpdatedAt(),
          messages: [...item.messages, userMessage, agentMessage],
        };
      });

      if (!found) {
        updated.unshift({
          id: targetConversationId,
          title: text.slice(0, 22) || "新会话",
          preview: "Agent 正在执行...",
          updatedAt: toUpdatedAt(),
          messages: [userMessage, agentMessage],
        });
      }
      return moveConversationToTop(updated, targetConversationId);
    });

    const controller = new AbortController();
    abortControllersRef.current.set(targetConversationId, controller);
    setStatusByConversation((prev) => ({ ...prev, [targetConversationId]: "thinking" }));
    setStatusMessageByConversation((prev) => ({ ...prev, [targetConversationId]: "正在准备任务上下文" }));

    const updateAgentMessage = (updater: (message: ChatMessage) => ChatMessage) => {
      setConversations((prev) => {
        const updated = prev.map((conversationItem) => {
          if (conversationItem.id !== targetConversationId) {
            return conversationItem;
          }
          const nextMessages = conversationItem.messages.map((message) => {
            if (message.id !== agentMessageId) {
              return message;
            }
            return updater(message);
          });

          const finalAgentMessage = nextMessages.find((message) => message.id === agentMessageId);
          const finalPreview = finalAgentMessage?.content?.trim()
            ? finalAgentMessage.content.slice(0, 80)
            : finalAgentMessage?.markdown?.replace(/\s+/g, " ").trim().slice(0, 80) || "Agent 已更新";

          return {
            ...conversationItem,
            preview: finalPreview,
            updatedAt: toUpdatedAt(),
            messages: nextMessages,
          };
        });
        return moveConversationToTop(updated, targetConversationId);
      });
    };

    try {
      await runtimeRef.current.execute(
        {
          sessionId: targetConversationId,
          task: text,
          workingDirectory,
          modelId,
          temperature,
          maxTokens,
          providerCredentials,
          selectedModelLabel,
          enabledMcps,
          enabledSkills,
          signal: controller.signal,
        },
        (event) => {
          if (event.type === "status") {
            setStatusByConversation((prev) => ({ ...prev, [targetConversationId]: event.status }));
            setStatusMessageByConversation((prev) => ({ ...prev, [targetConversationId]: event.message }));
            if (event.status === "failed" && event.message && event.message !== "任务失败") {
              updateAgentMessage((message) => ({
                ...message,
                content: `${message.content}\n\n> ERROR: ${event.message}`.trim(),
                markdown: `${message.markdown ?? ""}\n\n> ERROR: ${event.message}`.trim(),
              }));
            }
            return;
          }

          if (event.type === "text-start") {
            updateAgentMessage((message) => ({
              ...message,
              content: "",
              markdown: "",
            }));
            return;
          }

          if (event.type === "text-delta") {
            updateAgentMessage((message) => {
              const nextMarkdown = `${message.markdown ?? ""}${event.delta}`;
              return {
                ...message,
                content: nextMarkdown,
                markdown: nextMarkdown,
              };
            });
            return;
          }

          if (event.type === "text-complete") {
            updateAgentMessage((message) => ({
              ...message,
              content: event.content,
              markdown: event.content,
            }));
            return;
          }

          if (event.type === "tool-update") {
            updateAgentMessage((message) => ({
              ...message,
              tools: upsertTool(message.tools, {
                id: event.tool.id,
                name: event.tool.name,
                status: event.tool.status,
                summary: event.tool.summary,
                durationMs: event.tool.durationMs,
              }),
            }));
            return;
          }

          if (event.type === "todos-update") {
            updateAgentMessage((message) => ({
              ...message,
              todos: event.todos,
            }));
            return;
          }

          if (event.type === "files-update") {
            updateAgentMessage((message) => ({
              ...message,
              modifiedFiles: event.files,
            }));
            return;
          }

          if (event.type === "error") {
            updateAgentMessage((message) => {
              const block = `\n\n> ERROR: ${event.message}`;
              const markdown = `${message.markdown ?? ""}${block}`;
              return {
                ...message,
                content: markdown,
                markdown,
              };
            });
          }
        },
      );
    } catch (error) {
      const errorMessage = formatRuntimeError(error, "Agent runtime failed unexpectedly.");
      setStatusByConversation((prev) => ({ ...prev, [targetConversationId]: "failed" }));
      setStatusMessageByConversation((prev) => ({ ...prev, [targetConversationId]: errorMessage }));
      updateAgentMessage((message) => {
        const block = `\n\n> ERROR: ${errorMessage}`;
        const markdown = `${message.markdown ?? ""}${block}`;
        return {
          ...message,
          content: markdown,
          markdown,
        };
      });
    } finally {
      abortControllersRef.current.delete(targetConversationId);
    }
  };

  return {
    conversations,
    activeConversation,
    activeConversationId,
    createConversation,
    selectConversation,
    sendMessage,
    abortConversationRun,
    statusByConversation,
    statusMessageByConversation,
  };
}
