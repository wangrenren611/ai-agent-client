import { useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { RunStatusBar } from "@/components/chat/RunStatusBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AgentRuntimeStatus } from "@/types/agent";
import type { ConversationItem } from "@/types/chat";
import { ChatComposer } from "./ChatComposer";
import { ChatMessage } from "./ChatMessage";

interface ChatWindowProps {
  conversation: ConversationItem;
  onSendMessage: (content: string) => void;
  workingDirectory: string;
  isRunning: boolean;
  runtimeStatus: AgentRuntimeStatus;
  runtimeStatusMessage?: string;
  onAbort: () => void;
}

function isNearBottom(element: HTMLDivElement, threshold = 72) {
  return element.scrollHeight - element.scrollTop - element.clientHeight <= threshold;
}

export function ChatWindow({
  conversation,
  onSendMessage,
  workingDirectory,
  isRunning,
  runtimeStatus,
  runtimeStatusMessage,
  onAbort,
}: ChatWindowProps) {
  const streamRef = useRef<HTMLDivElement>(null);
  const prevConversationRef = useRef({
    id: conversation.id,
    messageCount: conversation.messages.length,
  });
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);
  const [hasNewMessages, setHasNewMessages] = useState(false);

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    const stream = streamRef.current;
    if (!stream) {
      return;
    }

    stream.scrollTo({
      top: stream.scrollHeight,
      behavior,
    });
  };

  useEffect(() => {
    const stream = streamRef.current;
    if (!stream) {
      return;
    }

    const handleScroll = () => {
      const nearBottom = isNearBottom(stream);
      setShouldAutoScroll(nearBottom);
      if (nearBottom) {
        setHasNewMessages(false);
      }
    };

    handleScroll();
    stream.addEventListener("scroll", handleScroll);
    return () => {
      stream.removeEventListener("scroll", handleScroll);
    };
  }, []);

  useEffect(() => {
    const prev = prevConversationRef.current;
    const switchedConversation = prev.id !== conversation.id;
    const appendedMessages = conversation.messages.length > prev.messageCount;

    if (switchedConversation) {
      setHasNewMessages(false);
      setShouldAutoScroll(true);
      requestAnimationFrame(() => {
        scrollToBottom("auto");
      });
    } else if (appendedMessages) {
      if (shouldAutoScroll) {
        requestAnimationFrame(() => {
          scrollToBottom("smooth");
        });
      } else {
        setHasNewMessages(true);
      }
    }

    prevConversationRef.current = {
      id: conversation.id,
      messageCount: conversation.messages.length,
    };
  }, [conversation.id, conversation.messages.length, shouldAutoScroll]);

  return (
    <Card className="flex min-h-0 flex-col rounded-none bg-background shadow-none">
      <CardHeader className="border-b border-border/70 pb-3 pt-3">
        <div className="min-w-0">
          <p className="text-[11px] text-muted-foreground">Active Session</p>
          <CardTitle className="mt-1 truncate font-heading text-[19px]">{conversation.title}</CardTitle>
        </div>
      </CardHeader>

      <CardContent className="flex min-h-0 flex-1 flex-col gap-0 p-0">
        <div className="relative min-h-0 flex-1">
          <div ref={streamRef} className="h-full space-y-4 overflow-y-auto px-4 py-3">
            {conversation.messages.map((message) => (
              <ChatMessage key={message.id} message={message} />
            ))}
            {runtimeStatus !== "idle" ? (
              <div>
                <RunStatusBar
                  status={runtimeStatus}
                  statusMessage={runtimeStatusMessage}
                />
              </div>
            ) : null}
          </div>

          {!shouldAutoScroll || hasNewMessages ? (
            <Button
              className="absolute bottom-3 right-3 h-8 rounded-full bg-background/95 px-3 text-xs shadow-md"
              onClick={() => {
                setHasNewMessages(false);
                setShouldAutoScroll(true);
                scrollToBottom("smooth");
              }}
              size="sm"
              type="button"
              variant="outline"
            >
              <ArrowDown className="h-3.5 w-3.5" />
              最新消息
            </Button>
          ) : null}
        </div>

        <div className="border-t border-border/70 px-3 py-2">
          <ChatComposer
            isRunning={isRunning}
            onAbort={onAbort}
            onSendMessage={onSendMessage}
            workingDirectory={workingDirectory}
          />
        </div>
      </CardContent>
    </Card>
  );
}
