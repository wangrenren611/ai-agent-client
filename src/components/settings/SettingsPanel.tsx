import { FormEvent, ReactNode, useMemo, useState } from "react";
import { Bot, PlugZap, Sparkles, Trash2 } from "lucide-react";
import { getProviderModel } from "@/lib/provider-config";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type {
  McpServer,
  ModelOption,
  ProviderCredential,
  SkillItem,
  SystemSettings,
} from "@/types/settings";

interface SettingsPanelProps {
  modelOptions: ModelOption[];
  settings: SystemSettings;
  onSetModelId: (modelId: string) => void;
  onSetTemperature: (temperature: number) => void;
  onSetMaxTokens: (maxTokens: number) => void;
  onSetProviderCredential: (provider: string, patch: Partial<ProviderCredential>) => void;
  onAddMcpServer: (name: string, endpoint: string) => void;
  onToggleMcpServer: (id: string) => void;
  onRemoveMcpServer: (id: string) => void;
  onAddSkill: (name: string, description: string) => void;
  onToggleSkill: (id: string) => void;
  onRemoveSkill: (id: string) => void;
}

function SectionHeader({
  icon,
  title,
  subtitle,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="mb-3 flex items-start gap-2">
      <div className="rounded-lg bg-secondary p-2 text-muted-foreground">{icon}</div>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  );
}

function McpRow({
  item,
  onToggle,
  onRemove,
}: {
  item: McpServer;
  onToggle: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="rounded-xl bg-secondary/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{item.name}</p>
          <p className="truncate text-xs text-muted-foreground">{item.endpoint}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge className={cn(item.enabled ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "")} variant={item.enabled ? "secondary" : "outline"}>
            {item.enabled ? "enabled" : "disabled"}
          </Badge>
          <Button onClick={onToggle} size="sm" type="button" variant="outline">
            {item.enabled ? "停用" : "启用"}
          </Button>
          <Button onClick={onRemove} size="sm" type="button" variant="ghost">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function SkillRow({
  item,
  onToggle,
  onRemove,
}: {
  item: SkillItem;
  onToggle: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="rounded-xl bg-secondary/40 p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{item.name}</p>
          <p className="line-clamp-2 text-xs text-muted-foreground">{item.description}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge className={cn(item.enabled ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "")} variant={item.enabled ? "secondary" : "outline"}>
            {item.enabled ? "enabled" : "disabled"}
          </Badge>
          <Button onClick={onToggle} size="sm" type="button" variant="outline">
            {item.enabled ? "停用" : "启用"}
          </Button>
          <Button onClick={onRemove} size="sm" type="button" variant="ghost">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export function SettingsPanel({
  modelOptions,
  settings,
  onSetModelId,
  onSetTemperature,
  onSetMaxTokens,
  onSetProviderCredential,
  onAddMcpServer,
  onToggleMcpServer,
  onRemoveMcpServer,
  onAddSkill,
  onToggleSkill,
  onRemoveSkill,
}: SettingsPanelProps) {
  const [mcpName, setMcpName] = useState("");
  const [mcpEndpoint, setMcpEndpoint] = useState("");
  const [skillName, setSkillName] = useState("");
  const [skillDescription, setSkillDescription] = useState("");

  const currentModel = useMemo(
    () => modelOptions.find((item) => item.id === settings.modelId),
    [modelOptions, settings.modelId],
  );
  const selectedModel = useMemo(() => getProviderModel(settings.modelId), [settings.modelId]);
  const currentCredential =
    settings.providerCredentials[selectedModel.provider] ?? {};

  const handleAddMcp = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = mcpName.trim();
    const endpoint = mcpEndpoint.trim();
    if (!name || !endpoint) {
      return;
    }
    onAddMcpServer(name, endpoint);
    setMcpName("");
    setMcpEndpoint("");
  };

  const handleAddSkill = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = skillName.trim();
    const description = skillDescription.trim();
    if (!name || !description) {
      return;
    }
    onAddSkill(name, description);
    setSkillName("");
    setSkillDescription("");
  };

  return (
    <Card className="flex min-h-0 flex-col rounded-none bg-background shadow-none">
      <CardHeader className="border-b border-border/70 pb-3 pt-3">
        <div className="min-w-0">
          <p className="text-[11px] text-muted-foreground">System Settings</p>
          <CardTitle className="mt-1 truncate font-heading text-[19px]">模型 / MCP / Skill</CardTitle>
        </div>
      </CardHeader>

      <CardContent className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-3 pb-2">
          <Card className="rounded-2xl border border-border/60 bg-card/90 shadow-sm">
            <CardContent className="p-4">
              <SectionHeader
                icon={<Bot className="h-4 w-4" />}
                subtitle="配置当前会话默认模型与生成参数"
                title="Model"
              />

              <div className="grid gap-3 md:grid-cols-[1.4fr_0.8fr_0.8fr]">
                <label className="space-y-1.5">
                  <span className="text-xs text-muted-foreground">模型</span>
                  <select
                    className="h-10 w-full rounded-lg border border-border/70 bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/50"
                    onChange={(event) => onSetModelId(event.target.value)}
                    value={settings.modelId}
                  >
                    {modelOptions.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label} ({item.provider})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs text-muted-foreground">Temperature</span>
                  <input
                    className="h-10 w-full rounded-lg border border-border/70 bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/50"
                    max={1}
                    min={0}
                    onChange={(event) => onSetTemperature(Number(event.target.value))}
                    step={0.1}
                    type="number"
                    value={settings.temperature}
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs text-muted-foreground">Max Tokens</span>
                  <input
                    className="h-10 w-full rounded-lg border border-border/70 bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/50"
                    max={65536}
                    min={256}
                    onChange={(event) => onSetMaxTokens(Number(event.target.value))}
                    step={256}
                    type="number"
                    value={settings.maxTokens}
                  />
                </label>
              </div>

              <div className="mt-3 grid gap-2 md:grid-cols-[1fr_1fr]">
                <label className="space-y-1.5">
                  <span className="text-xs text-muted-foreground">
                    API Key ({selectedModel.provider})
                  </span>
                  <input
                    className="h-10 w-full rounded-lg border border-border/70 bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/50"
                    onChange={(event) =>
                      onSetProviderCredential(selectedModel.provider, {
                        apiKey: event.target.value,
                      })
                    }
                    placeholder="输入对应 Provider 的 API Key"
                    type="password"
                    value={currentCredential.apiKey ?? ""}
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-xs text-muted-foreground">Base URL</span>
                  <input
                    className="h-10 w-full rounded-lg border border-border/70 bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/50"
                    onChange={(event) =>
                      onSetProviderCredential(selectedModel.provider, {
                        baseURL: event.target.value,
                      })
                    }
                    placeholder={selectedModel.baseURL}
                    value={currentCredential.baseURL ?? ""}
                  />
                </label>
                <label className="space-y-1.5 md:col-span-2">
                  <span className="text-xs text-muted-foreground">Endpoint Path</span>
                  <input
                    className="h-10 w-full rounded-lg border border-border/70 bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/50"
                    onChange={(event) =>
                      onSetProviderCredential(selectedModel.provider, {
                        endpointPath: event.target.value,
                      })
                    }
                    placeholder={selectedModel.endpointPath}
                    value={currentCredential.endpointPath ?? ""}
                  />
                </label>
              </div>

              <div className="mt-3 rounded-xl bg-secondary/40 p-3">
                <p className="text-xs text-muted-foreground">当前生效</p>
                <p className="mt-0.5 text-sm font-medium">
                  {currentModel?.label ?? settings.modelId}
                  <span className="ml-1 text-muted-foreground">· {currentModel?.provider ?? "Unknown"}</span>
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border border-border/60 bg-card/90 shadow-sm">
            <CardContent className="p-4">
              <SectionHeader
                icon={<PlugZap className="h-4 w-4" />}
                subtitle="管理可连接的 MCP 服务端"
                title="MCP Servers"
              />

              <form className="grid gap-2 md:grid-cols-[1fr_1fr_auto]" onSubmit={handleAddMcp}>
                <input
                  className="h-10 rounded-lg border border-border/70 bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/50"
                  onChange={(event) => setMcpName(event.target.value)}
                  placeholder="name, 如: github"
                  value={mcpName}
                />
                <input
                  className="h-10 rounded-lg border border-border/70 bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/50"
                  onChange={(event) => setMcpEndpoint(event.target.value)}
                  placeholder="endpoint, 如: stdio://github"
                  value={mcpEndpoint}
                />
                <Button className="h-10 rounded-lg" type="submit">
                  添加 MCP
                </Button>
              </form>

              <div className="mt-3 space-y-2">
                {settings.mcpServers.map((item) => (
                  <McpRow
                    item={item}
                    key={item.id}
                    onRemove={() => onRemoveMcpServer(item.id)}
                    onToggle={() => onToggleMcpServer(item.id)}
                  />
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border border-border/60 bg-card/90 shadow-sm">
            <CardContent className="p-4">
              <SectionHeader
                icon={<Sparkles className="h-4 w-4" />}
                subtitle="配置执行流程中可用的能力包"
                title="Skills"
              />

              <form className="grid gap-2 md:grid-cols-[0.9fr_1.1fr_auto]" onSubmit={handleAddSkill}>
                <input
                  className="h-10 rounded-lg border border-border/70 bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/50"
                  onChange={(event) => setSkillName(event.target.value)}
                  placeholder="skill name"
                  value={skillName}
                />
                <input
                  className="h-10 rounded-lg border border-border/70 bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/50"
                  onChange={(event) => setSkillDescription(event.target.value)}
                  placeholder="description"
                  value={skillDescription}
                />
                <Button className="h-10 rounded-lg" type="submit">
                  添加 Skill
                </Button>
              </form>

              <div className="mt-3 space-y-2">
                {settings.skills.map((item) => (
                  <SkillRow
                    item={item}
                    key={item.id}
                    onRemove={() => onRemoveSkill(item.id)}
                    onToggle={() => onToggleSkill(item.id)}
                  />
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </CardContent>
    </Card>
  );
}
