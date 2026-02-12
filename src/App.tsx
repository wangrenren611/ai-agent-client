import { useMemo, useState } from "react";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { SettingsPanel } from "@/components/settings/SettingsPanel";
import { ConversationList } from "@/components/sidebar/ConversationList";
import { WorkingDirectoryBar } from "@/components/workspace/WorkingDirectoryBar";
import { useAgentClient } from "@/hooks/useAgentClient";
import { useSystemSettings } from "@/hooks/useSystemSettings";
import { useTheme } from "@/hooks/useTheme";
import { useWorkingDirectory } from "@/hooks/useWorkingDirectory";
import type { AppPage } from "@/types/app";

function App() {
  const { theme, toggleTheme } = useTheme();
  const {
    error: workingDirectoryError,
    isSelecting: isSelectingWorkingDirectory,
    selectWorkingDirectory,
    workingDirectory,
  } = useWorkingDirectory();
  const {
    abortConversationRun,
    activeConversation,
    activeConversationId,
    conversations,
    createConversation,
    selectConversation,
    sendMessage,
    statusMessageByConversation,
    statusByConversation,
  } = useAgentClient();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [currentPage, setCurrentPage] = useState<AppPage>("chat");
  const {
    addMcpServer,
    addSkill,
    modelOptions,
    removeMcpServer,
    removeSkill,
    setMaxTokens,
    setModelId,
    setProviderCredential,
    setTemperature,
    settings,
    toggleMcpServer,
    toggleSkill,
  } = useSystemSettings();

  const activeStatus = statusByConversation[activeConversationId] ?? "idle";
  const activeStatusMessage = statusMessageByConversation[activeConversationId] ?? "";
  const selectedModelLabel = useMemo(() => {
    const selected = modelOptions.find((item) => item.id === settings.modelId);
    return selected ? `${selected.label} (${selected.provider})` : settings.modelId;
  }, [modelOptions, settings.modelId]);

  const enabledMcps = useMemo(
    () => settings.mcpServers.filter((item) => item.enabled).map((item) => item.name),
    [settings.mcpServers],
  );
  const enabledSkills = useMemo(
    () => settings.skills.filter((item) => item.enabled).map((item) => item.name),
    [settings.skills],
  );

  const handleSelectConversation = (id: string) => {
    setCurrentPage("chat");
    selectConversation(id);
  };

  const handleSendMessage = async (content: string) => {
    if (!activeConversation) {
      return;
    }

    await sendMessage({
      conversationId: activeConversation.id,
      content,
      workingDirectory,
      modelId: settings.modelId,
      temperature: settings.temperature,
      maxTokens: settings.maxTokens,
      providerCredentials: settings.providerCredentials,
      selectedModelLabel,
      enabledMcps,
      enabledSkills,
    });
  };

  if (!activeConversation) {
    return null;
  }

  return (
    <main className="h-screen bg-background text-foreground">
      <div className="mx-auto flex h-full w-full overflow-hidden bg-card">
        <div className="flex w-full flex-col">
          <WorkingDirectoryBar
            error={workingDirectoryError}
            isSelecting={isSelectingWorkingDirectory}
            onPickDirectory={selectWorkingDirectory}
            workingDirectory={workingDirectory}
          />

          <div
            className="grid min-h-0 flex-1 transition-[grid-template-columns] duration-200"
            style={{
              gridTemplateColumns: sidebarCollapsed
                ? "64px minmax(0, 1fr)"
                : "300px minmax(0, 1fr)",
            }}
          >
            <ConversationList
              activeConversationId={activeConversation.id}
              collapsed={sidebarCollapsed}
              conversations={conversations}
              currentPage={currentPage}
              currentStatus={activeStatus}
              onCreateConversation={() => {
                createConversation();
                setCurrentPage("chat");
              }}
              onSelectConversation={handleSelectConversation}
              onSelectPage={setCurrentPage}
              onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
              onToggleTheme={toggleTheme}
              theme={theme}
            />
            {currentPage === "chat" ? (
              <ChatWindow
                conversation={activeConversation}
                isRunning={activeStatus === "running" || activeStatus === "thinking"}
                onAbort={() => abortConversationRun(activeConversation.id)}
                onSendMessage={handleSendMessage}
                runtimeStatus={activeStatus}
                runtimeStatusMessage={activeStatusMessage}
                workingDirectory={workingDirectory}
              />
            ) : (
              <SettingsPanel
                modelOptions={modelOptions}
                onAddMcpServer={addMcpServer}
                onAddSkill={addSkill}
                onRemoveMcpServer={removeMcpServer}
                onRemoveSkill={removeSkill}
                onSetMaxTokens={setMaxTokens}
                onSetModelId={setModelId}
                onSetProviderCredential={setProviderCredential}
                onSetTemperature={setTemperature}
                onToggleMcpServer={toggleMcpServer}
                onToggleSkill={toggleSkill}
                settings={settings}
              />
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

export default App;
