import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface MarkdownMessageCardProps {
  content: string;
  timestamp: string;
}

export function MarkdownMessageCard({ content, timestamp }: MarkdownMessageCardProps) {
  return (
    <div className="max-w-[860px] bg-transparent px-1 py-1 text-foreground">
      <div className="markdown-body text-[14px] leading-6">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
      </div>
      <time className="mt-1 block text-[10px] text-muted-foreground">{timestamp}</time>
    </div>
  );
}
