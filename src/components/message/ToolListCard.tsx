import { Hammer, LoaderCircle, OctagonAlert, SearchCheck, Timer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ToolExecution, ToolStatus } from "@/types/chat";

interface ToolListCardProps {
  tools: ToolExecution[];
}

function getStatusStyle(status: ToolStatus) {
  if (status === "success") {
    return "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200";
  }
  if (status === "failed") {
    return "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200";
  }
  if (status === "running") {
    return "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200";
  }
  return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200";
}

function getStatusIcon(status: ToolStatus) {
  if (status === "success") {
    return <SearchCheck className="h-3.5 w-3.5" />;
  }
  if (status === "failed") {
    return <OctagonAlert className="h-3.5 w-3.5" />;
  }
  if (status === "running") {
    return <LoaderCircle className="h-3.5 w-3.5 animate-spin" />;
  }
  return <Hammer className="h-3.5 w-3.5" />;
}

export function ToolListCard({ tools }: ToolListCardProps) {
  if (tools.length === 0) {
    return null;
  }

  return (
    <div className="ml-9 max-w-[860px] rounded-lg bg-transparent px-1 py-0.5">
      <div className="mb-1 flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
        <Hammer className="h-3.5 w-3.5" />
        Tool Activity
      </div>

      <div className="space-y-1.5">
        {tools.map((tool) => (
          <div key={tool.id} className="flex items-center justify-between gap-2 rounded-md bg-muted/35 px-2 py-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-foreground">{tool.name}</p>
                {tool.summary ? <p className="truncate text-[11px] text-muted-foreground">{tool.summary}</p> : null}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {tool.durationMs ? (
                <p className="flex items-center gap-1 text-[10px] text-muted-foreground">
                  <Timer className="h-3 w-3" />
                  {tool.durationMs} ms
                </p>
              ) : null}
              <Badge className={cn("gap-1 border-0 text-[10px]", getStatusStyle(tool.status))}>
                {getStatusIcon(tool.status)}
                {tool.status}
              </Badge>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
