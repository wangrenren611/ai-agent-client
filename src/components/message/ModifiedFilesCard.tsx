import { FileCode2, FileMinus2, FilePenLine, Files } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { FileChangeType, ModifiedFileEntry } from "@/types/chat";

interface ModifiedFilesCardProps {
  files: ModifiedFileEntry[];
}

function changeStyle(changeType: FileChangeType) {
  if (changeType === "created") {
    return "text-green-700 dark:text-green-300";
  }
  if (changeType === "deleted") {
    return "text-red-700 dark:text-red-300";
  }
  return "text-amber-700 dark:text-amber-300";
}

function changeIcon(changeType: FileChangeType) {
  if (changeType === "created") {
    return <FileCode2 className="h-3.5 w-3.5" />;
  }
  if (changeType === "deleted") {
    return <FileMinus2 className="h-3.5 w-3.5" />;
  }
  return <FilePenLine className="h-3.5 w-3.5" />;
}

export function ModifiedFilesCard({ files }: ModifiedFilesCardProps) {
  if (files.length === 0) {
    return null;
  }

  return (
    <Card className="ml-9 max-w-[860px] rounded-xl border border-border/70 bg-card p-3 shadow-sm">
      <div className="mb-2 flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
        <Files className="h-3.5 w-3.5" />
        Modified Files
      </div>

      <ul className="space-y-1.5">
        {files.map((file) => (
          <li key={`${file.path}-${file.changeType}`} className="rounded-md border border-border/60 bg-muted/45 px-2 py-1.5">
            <p className="truncate text-xs font-medium text-foreground">{file.path}</p>
            <p className={cn("mt-0.5 flex items-center gap-1 text-[11px]", changeStyle(file.changeType))}>
              {changeIcon(file.changeType)}
              {file.changeType}
              {file.summary ? <span className="text-muted-foreground">- {file.summary}</span> : null}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
