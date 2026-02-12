import { cn } from "@/lib/utils";

interface UserMessageCardProps {
  content: string;
  timestamp: string;
}

export function UserMessageCard({ content, timestamp }: UserMessageCardProps) {
  return (
    <div className="max-w-[720px] rounded-2xl rounded-br-sm bg-secondary px-3.5 py-2.5 text-secondary-foreground">
      <p className="text-sm leading-relaxed">{content}</p>
      <time className={cn("mt-1 block text-[10px] text-muted-foreground")}>{timestamp}</time>
    </div>
  );
}
