import { listWorkspaceEntries, llmChatCompletion, summarizeEntriesForPrompt } from "@/lib/agent-tools";
import { formatRuntimeError } from "@/lib/error-utils";
import {
  AGENT_TOOLS,
  MAX_QUERY_LENGTH,
  MAX_STEPS,
  assertNotAborted,
  buildDefaultTodos,
  createId,
  createSystemPrompt,
  executeRuntimeToolCall,
  resolveProviderConnection,
  safeParseJson,
  sleep,
  updateTodoStatus,
} from "@/lib/agent-runtime-utils";
import type {
  AgentExecutionContext,
  AgentRuntimeCallback,
  AgentRuntimeSnapshot,
  AgentRuntimeStatus,
  AgentToolLog,
} from "@/types/agent";
import type { LlmMessage, LlmResponse } from "@/lib/agent-runtime-utils";
import type { TodoEntry, ToolExecution } from "@/types/chat";

export class UniversalAgentRuntime {
  async execute(context: AgentExecutionContext, onEvent: AgentRuntimeCallback): Promise<AgentRuntimeSnapshot> {
    this.validateContext(context);
    const snapshot: AgentRuntimeSnapshot = {
      status: "idle",
      text: "",
      tools: [],
      todos: buildDefaultTodos(),
      modifiedFiles: [],
    };

    const emitStatus = (status: AgentRuntimeStatus, message: string) => {
      snapshot.status = status;
      onEvent({ type: "status", status, message });
    };
    const emitTool = (tool: AgentToolLog) => {
      const existingIndex = snapshot.tools.findIndex((item) => item.id === tool.id);
      const mapped: ToolExecution = {
        id: tool.id,
        name: tool.name,
        summary: tool.summary,
        status: tool.status,
        durationMs: tool.durationMs,
      };
      if (existingIndex >= 0) {
        snapshot.tools[existingIndex] = mapped;
      } else {
        snapshot.tools.push(mapped);
      }
      onEvent({ type: "tool-update", tool });
    };
    const emitTodos = (todos: TodoEntry[]) => {
      snapshot.todos = todos;
      onEvent({ type: "todos-update", todos });
    };
    const emitFiles = () => {
      onEvent({ type: "files-update", files: snapshot.modifiedFiles });
    };
    const streamText = async (text: string) => {
      onEvent({ type: "text-start" });
      for (let index = 0; index < text.length; index += 32) {
        assertNotAborted(context.signal);
        const delta = text.slice(index, index + 32);
        snapshot.text += delta;
        onEvent({ type: "text-delta", delta });
        await sleep(12, context.signal);
      }
      onEvent({ type: "text-complete", content: snapshot.text });
    };

    try {
      const provider = resolveProviderConnection(context);
      emitStatus("thinking", "正在准备工作区上下文");
      emitTodos(snapshot.todos);

      const scanToolId = createId("tool");
      const scanStart = performance.now();
      emitTool({
        id: scanToolId,
        name: "workspace.scan",
        status: "running",
        summary: "扫描文件索引",
      });
      let workspaceEntries: Array<{ path: string; isDirectory: boolean }> = [];
      try {
        workspaceEntries = await listWorkspaceEntries(context.workingDirectory, 4, 1000);
      } catch (error) {
        const message = formatRuntimeError(error, "工作区扫描失败");
        emitTool({
          id: scanToolId,
          name: "workspace.scan",
          status: "failed",
          summary: message,
          durationMs: Math.round(performance.now() - scanStart),
        });
        throw new Error(message);
      }
      const workspaceSummary = summarizeEntriesForPrompt(
        workspaceEntries,
        context.workingDirectory,
        12,
      );
      emitTool({
        id: scanToolId,
        name: "workspace.scan",
        status: "success",
        summary: `索引 ${workspaceEntries.length} 项`,
        durationMs: Math.round(performance.now() - scanStart),
      });

      let todos = updateTodoStatus(snapshot.todos, "todo-analyze", "done");
      todos = updateTodoStatus(todos, "todo-execute", "doing");
      emitTodos(todos);

      const messages: LlmMessage[] = [
        { role: "system", content: createSystemPrompt(context, workspaceSummary) },
        { role: "user", content: context.task },
      ];

      let finalContent = "";
      emitStatus("running", "正在调用模型与工具");

      for (let step = 0; step < MAX_STEPS; step += 1) {
        assertNotAborted(context.signal);

        let response: LlmResponse;
        try {
          response = await llmChatCompletion<LlmResponse>({
            requestId: createId("llm"),
            baseURL: provider.baseURL,
            apiKey: provider.apiKey,
            endpointPath: provider.endpointPath,
            timeoutMs: 180_000,
            body: {
              model: provider.modelName,
              temperature: context.temperature,
              max_tokens: context.maxTokens,
              messages,
              tools: AGENT_TOOLS,
              tool_choice: "auto",
              stream: false,
            },
          }, context.signal);
        } catch (error) {
          throw new Error(
            formatRuntimeError(
              error,
              `LLM 请求失败(provider=${provider.providerName}, model=${provider.modelName}, baseURL=${provider.baseURL})`,
            ),
          );
        }

        const choice = response.choices?.[0];
        const assistantContent = (choice?.message?.content ?? "").trim();
        const toolCalls = choice?.message?.tool_calls ?? [];
        messages.push({
          role: "assistant",
          content: assistantContent,
          tool_calls: toolCalls.length > 0 ? toolCalls : undefined,
        });

        if (toolCalls.length === 0) {
          finalContent = assistantContent || "模型未返回文本内容，请重试。";
          break;
        }

        for (const toolCall of toolCalls) {
          assertNotAborted(context.signal);
          const toolId = createId("tool");
          const start = performance.now();
          emitTool({
            id: toolId,
            name: toolCall.function.name,
            status: "running",
            summary: "执行中",
          });

          try {
            const result = await executeRuntimeToolCall(
              toolCall.function.name,
              safeParseJson(toolCall.function.arguments || "{}"),
              context,
              snapshot,
            );
            messages.push({
              role: "tool",
              tool_call_id: toolCall.id,
              content: JSON.stringify(result.payload),
            });
            emitTool({
              id: toolId,
              name: toolCall.function.name,
              status: "success",
              summary: result.summary || "执行成功",
              durationMs: Math.round(performance.now() - start),
            });
            if (result.todos) {
              todos = result.todos;
              emitTodos(todos);
            }
            if (result.fileUpdated) {
              emitFiles();
            }
          } catch (error) {
            const message = formatRuntimeError(error, "工具执行失败");
            messages.push({
              role: "tool",
              tool_call_id: toolCall.id,
              content: JSON.stringify({ success: false, error: message }),
            });
            emitTool({
              id: toolId,
              name: toolCall.function.name,
              status: "failed",
              summary: message,
              durationMs: Math.round(performance.now() - start),
            });
          }
        }
      }

      if (!finalContent) {
        finalContent = "已完成工具执行，但模型未给出最终总结。";
      }

      await streamText(finalContent);
      todos = updateTodoStatus(todos, "todo-execute", "done");
      todos = updateTodoStatus(todos, "todo-answer", "done");
      emitTodos(todos);
      emitStatus("completed", "执行完成");
      return snapshot;
    } catch (error) {
      const aborted = error instanceof Error && error.message === "aborted";
      if (aborted) {
        snapshot.status = "aborted";
        onEvent({ type: "status", status: "aborted", message: "任务已取消" });
        return snapshot;
      }

      const message = formatRuntimeError(error, "执行失败");
      snapshot.status = "failed";
      onEvent({ type: "error", message });
      onEvent({ type: "status", status: "failed", message });
      return snapshot;
    }
  }

  private validateContext(context: AgentExecutionContext): void {
    if (!context.sessionId) {
      throw new Error("Session ID is required.");
    }
    if (!context.task || typeof context.task !== "string") {
      throw new Error("Task is required.");
    }
    if (context.task.length > MAX_QUERY_LENGTH) {
      throw new Error("Task exceeds maximum length.");
    }
    if (!context.workingDirectory) {
      throw new Error("Working directory is required.");
    }
  }
}
