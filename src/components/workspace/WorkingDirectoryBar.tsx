import { FolderOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface WorkingDirectoryBarProps {
  error?: string;
  isSelecting: boolean;
  onPickDirectory: () => void;
  workingDirectory: string;
}

export function WorkingDirectoryBar({
  error,
  isSelecting,
  onPickDirectory,
  workingDirectory,
}: WorkingDirectoryBarProps) {
  return (
    <Card className="relative flex items-center gap-3 rounded-none border-b border-border/70 bg-background px-4 py-2.5 shadow-none">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-muted-foreground">Current Working Directory</p>
        <p
          className={cn(
            "truncate text-sm font-medium",
            workingDirectory ? "text-foreground" : "text-muted-foreground",
          )}
          title={workingDirectory}
        >
          {workingDirectory || "未选择目录"}
        </p>
        {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : null}
      </div>

      <Button
        className="rounded-lg bg-secondary px-3 text-xs text-secondary-foreground hover:bg-secondary/85"
        disabled={isSelecting}
        onClick={onPickDirectory}
        size="sm"
        type="button"
        variant="secondary"
      >
        <FolderOpen className="h-4 w-4" />
        {isSelecting ? "选择中..." : "选择目录"}
      </Button>
    </Card>
  );
}
