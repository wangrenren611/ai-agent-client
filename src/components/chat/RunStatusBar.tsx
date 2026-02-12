import { AlertTriangle, CheckCircle2, LoaderCircle, StopCircle } from "lucide-react";
import type { AgentRuntimeStatus } from "@/types/agent";
import { cn } from "@/lib/utils";

interface RunStatusBarProps {
  status: AgentRuntimeStatus;
  statusMessage?: string;
}

function statusText(
  status: AgentRuntimeStatus,
  statusMessage?: string,
): string {
  if (status === "running" || status === "thinking") {
    return "思考中...";
  }
  if (status === "failed") {
    return statusMessage?.trim() ? `失败：${statusMessage}` : "失败：执行异常";
  }
  if (status === "completed") {
    return statusMessage?.trim() || "已完成";
  }
  if (status === "aborted") {
    return statusMessage?.trim() || "已中断";
  }
  return "待命";
}

function statusStyle(status: AgentRuntimeStatus): string {
  if (status === "running" || status === "thinking") {
    return "bg-amber-50 text-amber-800 dark:bg-amber-900/25 dark:text-amber-200";
  }
  if (status === "failed") {
    return "bg-red-50 text-red-700 dark:bg-red-900/25 dark:text-red-200";
  }
  if (status === "completed") {
    return "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/25 dark:text-emerald-200";
  }
  if (status === "aborted") {
    return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200";
  }
  return "bg-transparent text-muted-foreground";
}

function StatusIcon({ status }: { status: AgentRuntimeStatus }) {
  if (status === "running" || status === "thinking") {
    return <LoaderCircle className="h-3.5 w-3.5 animate-spin" />;
  }
  if (status === "failed") {
    return <AlertTriangle className="h-3.5 w-3.5" />;
  }
  if (status === "completed") {
    return <CheckCircle2 className="h-3.5 w-3.5" />;
  }
  if (status === "aborted") {
    return <StopCircle className="h-3.5 w-3.5" />;
  }
  return <span className="h-2 w-2 rounded-full bg-muted-foreground/70" />;
}

export function RunStatusBar({ status, statusMessage }: RunStatusBarProps) {
  return (
    <div className={cn("mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-md px-2 py-1 text-[11px]", statusStyle(status))}>
      <StatusIcon status={status} />
      <span className="truncate">{statusText(status, statusMessage)}</span>
    </div>
  );
}
