import { MessageSquare, PanelLeftClose, PanelLeftOpen, Plus, Settings2 } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Theme } from "@/hooks/useTheme";
import { cn } from "@/lib/utils";
import type { AppPage } from "@/types/app";
import type { ConversationItem } from "@/types/chat";

interface ConversationListProps {
  conversations: ConversationItem[];
  activeConversationId: string;
  onSelectConversation: (id: string) => void;
  onCreateConversation: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  theme: Theme;
  onToggleTheme: () => void;
  currentPage: AppPage;
  onSelectPage: (page: AppPage) => void;
  currentStatus: "idle" | "thinking" | "running" | "completed" | "failed" | "aborted";
}

export function ConversationList({
  conversations,
  activeConversationId,
  onSelectConversation,
  onCreateConversation,
  collapsed,
  onToggleCollapse,
  theme,
  onToggleTheme,
  currentPage,
  onSelectPage,
  currentStatus,
}: ConversationListProps) {
  const statusLabel =
    currentStatus === "running" || currentStatus === "thinking"
      ? "Agent Busy"
      : currentStatus === "failed"
        ? "Agent Error"
        : currentStatus === "aborted"
          ? "Agent Stopped"
          : "Agent Online";

  return (
    <aside
      className={cn(
        "flex min-h-0 flex-col border-r border-sidebar-border/90 bg-sidebar text-sidebar-foreground",
        collapsed ? "p-2" : "p-3",
      )}
    >
      <div className={cn("flex items-start gap-2", collapsed ? "justify-center" : "justify-between")}>
        {!collapsed ? (
          <div className="space-y-1">
            <p className="text-[11px] text-muted-foreground">Workspace</p>
            <h1 className="font-heading text-lg leading-tight">Threads</h1>
          </div>
        ) : null}

        <Button
          className={cn("rounded-lg", collapsed ? "h-8 w-8 p-0" : "h-8 px-2")}
          onClick={onToggleCollapse}
          size="sm"
          type="button"
          variant="ghost"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </Button>
      </div>

      <Button
        className={cn(
          "mt-2.5 rounded-lg",
          collapsed ? "h-9 justify-center px-0" : "justify-start bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90",
        )}
        onClick={onCreateConversation}
        size="sm"
        type="button"
        variant={collapsed ? "ghost" : "default"}
      >
        <Plus className="h-4 w-4" />
        {!collapsed ? "New Session" : null}
      </Button>

      <div className={cn("mt-2.5 flex gap-1", collapsed ? "flex-col" : "items-center")}>
        <Button
          className={cn("rounded-lg", collapsed ? "h-9 w-full px-0" : "flex-1")}
          onClick={() => onSelectPage("chat")}
          size="sm"
          type="button"
          variant={currentPage === "chat" ? "secondary" : "ghost"}
        >
          <MessageSquare className="h-4 w-4" />
          {!collapsed ? "会话" : null}
        </Button>
        <Button
          className={cn("rounded-lg", collapsed ? "h-9 w-full px-0" : "flex-1")}
          onClick={() => onSelectPage("settings")}
          size="sm"
          type="button"
          variant={currentPage === "settings" ? "secondary" : "ghost"}
        >
          <Settings2 className="h-4 w-4" />
          {!collapsed ? "系统" : null}
        </Button>
      </div>

      <div className={cn("mt-2.5 flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto", collapsed ? "pr-0" : "pr-1")}>
        {conversations.map((conversation) => {
          const isActive = conversation.id === activeConversationId;
          const titleInitial = conversation.title.slice(0, 1);

          return (
            <button
              key={conversation.id}
              className={cn(
                "group relative rounded-lg transition-all",
                collapsed ? "flex h-11 items-center justify-center p-0 text-center" : "px-2.5 py-2 text-left",
                "border border-transparent bg-transparent hover:border-sidebar-border hover:bg-sidebar-accent",
                isActive && currentPage === "chat" && "border-sidebar-border bg-sidebar-accent",
              )}
              onClick={() => onSelectConversation(conversation.id)}
              title={collapsed ? conversation.title : undefined}
              type="button"
            >
              {collapsed ? (
                <span className="text-xs font-semibold text-foreground">{titleInitial}</span>
              ) : (
                <>
                  <div className="mb-1 flex items-center gap-2">
                    <h2 className="min-w-0 flex-1 truncate text-[13px] font-semibold leading-tight">
                      {conversation.title}
                    </h2>
                    <span className="text-[10px] text-muted-foreground">{conversation.updatedAt}</span>
                  </div>
                  <p className="truncate text-[11px] text-muted-foreground">{conversation.preview}</p>
                </>
              )}
              {conversation.unreadCount ? (
                <Badge
                  className={cn(
                    "absolute h-4 min-w-4 bg-primary px-1 text-[10px]",
                    collapsed ? "right-1 top-1" : "bottom-2 right-2",
                  )}
                  variant="default"
                >
                  {conversation.unreadCount}
                </Badge>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="mt-2.5 border-t border-sidebar-border/80 pt-2.5">
        <div className={cn("rounded-lg bg-sidebar-accent px-2.5 py-2", collapsed ? "text-center" : "")}>
          {!collapsed ? (
            <div className="flex items-center justify-between">
              <p className="text-[11px] text-muted-foreground">Status</p>
              <Badge className="rounded-full bg-secondary px-2 text-[10px] text-secondary-foreground" variant="secondary">
                {statusLabel}
              </Badge>
            </div>
          ) : (
            <Badge className="rounded-full bg-secondary px-2 text-[10px] text-secondary-foreground" variant="secondary">
              {currentStatus === "running" || currentStatus === "thinking" ? "Run" : "On"}
            </Badge>
          )}
        </div>
        <ThemeToggle
          className="mt-2 w-full justify-center"
          compact={collapsed}
          onToggle={onToggleTheme}
          theme={theme}
        />
      </div>
    </aside>
  );
}
