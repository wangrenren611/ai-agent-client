import { CheckCircle2, CircleDashed, ListTodo, LoaderCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { TodoEntry } from "@/types/chat";

interface TodoListCardProps {
  todos: TodoEntry[];
}

function statusIcon(status: TodoEntry["status"]) {
  if (status === "done") {
    return <CheckCircle2 className="h-4 w-4 text-green-600" />;
  }
  if (status === "doing") {
    return <LoaderCircle className="h-4 w-4 animate-spin text-amber-600" />;
  }
  return <CircleDashed className="h-4 w-4 text-muted-foreground" />;
}

export function TodoListCard({ todos }: TodoListCardProps) {
  if (todos.length === 0) {
    return null;
  }

  return (
    <Card className="ml-9 max-w-[860px] rounded-xl border border-border/70 bg-card p-3 shadow-sm">
      <div className="mb-2 flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
        <ListTodo className="h-3.5 w-3.5" />
        Current Todos
      </div>

      <ul className="space-y-1.5">
        {todos.map((todo) => (
          <li key={todo.id} className="flex items-center gap-2 rounded-md border border-border/60 bg-muted/45 px-2 py-1.5 text-xs">
            {statusIcon(todo.status)}
            <span>{todo.text}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
