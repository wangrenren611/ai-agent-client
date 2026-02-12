import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Theme } from "@/hooks/useTheme";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  theme: Theme;
  onToggle: () => void;
  className?: string;
  compact?: boolean;
}

export function ThemeToggle({ theme, onToggle, className, compact = false }: ThemeToggleProps) {
  const isDark = theme === "dark";

  return (
    <Button
      aria-label={isDark ? "切换到浅色主题" : "切换到深色主题"}
      className={cn(
        "h-8 rounded-lg bg-secondary px-2.5 text-xs text-secondary-foreground hover:bg-secondary/85",
        className,
      )}
      onClick={onToggle}
      size="sm"
      type="button"
      variant="secondary"
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      {!compact ? <span className="text-xs">{isDark ? "浅色" : "深色"}</span> : null}
    </Button>
  );
}
