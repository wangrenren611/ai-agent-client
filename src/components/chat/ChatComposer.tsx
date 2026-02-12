import { FormEvent, useEffect, useRef, useState } from "react";
import { LoaderCircle, SendHorizontal, Square } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ChatComposerProps {
  onSendMessage: (content: string) => void;
  workingDirectory: string;
  isRunning: boolean;
  onAbort: () => void;
}

export function ChatComposer({
  onSendMessage,
  workingDirectory: _workingDirectory,
  isRunning,
  onAbort,
}: ChatComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [inputValue, setInputValue] = useState("");
  const [isComposing, setIsComposing] = useState(false);
  const composingRef = useRef(false);

  useEffect(() => {
    // 自动 focus 到 textarea，帮助解决 macOS 中文输入问题
    const timer = setTimeout(() => {
      textareaRef.current?.focus();
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isRunning || composingRef.current) {
      return;
    }

    const text = textareaRef.current?.value ?? "";
    const content = text.trim();
    if (!content) {
      return;
    }

    onSendMessage(content);
    if (textareaRef.current) {
      textareaRef.current.value = "";
    }
    setInputValue("");
  };

  // 使用原生 input 事件而不是 React onChange
  const handleInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
    const target = e.currentTarget;
    setInputValue(target.value);
  };

  return (
    <div className="space-y-1.5">
      <form
        className="flex items-end gap-2 rounded-xl border border-border/70 bg-background p-2 shadow-sm"
        onSubmit={handleSubmit}
      >
        <div className="flex-1">
          <textarea
            ref={textareaRef}
            className="max-h-28 min-h-10 w-full border-0 bg-transparent text-sm text-foreground shadow-none outline-none placeholder:text-muted-foreground focus-visible:ring-0"
            defaultValue=""
            tabIndex={0}
            onInput={handleInput}
            onCompositionStart={() => {
              composingRef.current = true;
              setIsComposing(true);
            }}
            onCompositionEnd={(e) => {
              composingRef.current = false;
              setIsComposing(false);
              setInputValue(e.currentTarget.value);
            }}
            onKeyDown={(e) => {
                // 如果正在输入中文（面板还没关），则不触发发送逻辑
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                
                if (e.key === 'Enter') {
                   e.currentTarget.form?.requestSubmit();
                }
              }}
            // onKeyDown={(e) => {
            //   // 处理 Enter 键发送（Cmd/Ctrl+Enter 或单独 Enter）
            //   if (e.key === "Enter" && !e.shiftKey && !composingRef.current) {
            //     e.preventDefault();
            //     e.currentTarget.form?.requestSubmit();
            //   }
            // }}
            placeholder="输入任务"
            rows={1}
            // spellCheck={false}
            // autoCapitalize="off"
            // autoCorrect="off"
            // autoComplete="off"
            // data-gramm="false"
            // lang="zh-CN"
            // inputMode="text"
          />
        </div>
        {isRunning ? (
          <Button
            className="h-9 shrink-0 rounded-full px-3.5"
            onClick={onAbort}
            size="sm"
            type="button"
            variant="outline"
          >
            <LoaderCircle className="h-4 w-4 animate-spin" />
            <Square className="h-3.5 w-3.5 fill-current" />
            停止
          </Button>
        ) : (
          <Button
            className="h-9 shrink-0 rounded-full px-3.5"
            disabled={!inputValue.trim() && !textareaRef.current?.value.trim()}
            size="sm"
            type="submit"
          >
            <SendHorizontal className="h-4 w-4" />
            发送
          </Button>
        )}
      </form>
    </div>
  );
}
