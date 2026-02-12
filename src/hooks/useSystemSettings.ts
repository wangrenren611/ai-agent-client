import { useEffect, useState } from "react";
import { PROVIDER_MODELS } from "@/lib/provider-config";
import type { McpServer, ModelOption, SkillItem, SystemSettings } from "@/types/settings";

const STORAGE_KEY = "agent-system-settings";

export const modelOptions: ModelOption[] = PROVIDER_MODELS.map((item) => ({
  id: item.id,
  label: item.label,
  provider: item.provider,
}));

const providerCredentials: SystemSettings["providerCredentials"] = PROVIDER_MODELS.reduce(
  (acc, model) => {
    if (!acc[model.provider]) {
      acc[model.provider] = {
        apiKey: "",
        baseURL: model.baseURL,
        endpointPath: model.endpointPath,
      };
    }
    return acc;
  },
  {} as SystemSettings["providerCredentials"],
);

const defaultSettings: SystemSettings = {
  modelId: modelOptions[0].id,
  temperature: 0.3,
  maxTokens: 4096,
  providerCredentials,
  mcpServers: [
    { id: "mcp-1", name: "filesystem", endpoint: "stdio://filesystem", enabled: true },
  ],
  skills: [
    { id: "skill-1", name: "code-review", description: "静态检查与修改建议", enabled: true },
    { id: "skill-2", name: "terminal-runner", description: "命令执行与结果分析", enabled: true },
  ],
};

function safeParseSettings(raw: string | null): SystemSettings {
  if (!raw) {
    return defaultSettings;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<SystemSettings>;
    const normalizedModelId =
      typeof parsed.modelId === "string" && modelOptions.some((item) => item.id === parsed.modelId)
        ? parsed.modelId
        : defaultSettings.modelId;

    return {
      ...defaultSettings,
      ...parsed,
      modelId: normalizedModelId,
      providerCredentials:
        parsed.providerCredentials && typeof parsed.providerCredentials === "object"
          ? {
              ...defaultSettings.providerCredentials,
              ...parsed.providerCredentials,
            }
          : defaultSettings.providerCredentials,
      mcpServers: Array.isArray(parsed.mcpServers)
        ? parsed.mcpServers
        : defaultSettings.mcpServers,
      skills: Array.isArray(parsed.skills) ? parsed.skills : defaultSettings.skills,
    };
  } catch {
    return defaultSettings;
  }
}

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`;
}

export function useSystemSettings() {
  const [settings, setSettings] = useState<SystemSettings>(() => {
    if (typeof window === "undefined") {
      return defaultSettings;
    }
    return safeParseSettings(window.localStorage.getItem(STORAGE_KEY));
  });

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }, [settings]);

  const setModelId = (modelId: string) => {
    setSettings((prev) => ({ ...prev, modelId }));
  };

  const setTemperature = (temperature: number) => {
    setSettings((prev) => ({ ...prev, temperature }));
  };

  const setMaxTokens = (maxTokens: number) => {
    setSettings((prev) => ({ ...prev, maxTokens }));
  };

  const setProviderCredential = (
    provider: string,
    patch: { apiKey?: string; baseURL?: string; endpointPath?: string },
  ) => {
    setSettings((prev) => ({
      ...prev,
      providerCredentials: {
        ...prev.providerCredentials,
        [provider]: {
          ...prev.providerCredentials[provider],
          ...patch,
        },
      },
    }));
  };

  const addMcpServer = (name: string, endpoint: string) => {
    const item: McpServer = {
      id: createId("mcp"),
      name,
      endpoint,
      enabled: true,
    };

    setSettings((prev) => ({ ...prev, mcpServers: [item, ...prev.mcpServers] }));
  };

  const toggleMcpServer = (id: string) => {
    setSettings((prev) => ({
      ...prev,
      mcpServers: prev.mcpServers.map((item) =>
        item.id === id ? { ...item, enabled: !item.enabled } : item,
      ),
    }));
  };

  const removeMcpServer = (id: string) => {
    setSettings((prev) => ({
      ...prev,
      mcpServers: prev.mcpServers.filter((item) => item.id !== id),
    }));
  };

  const addSkill = (name: string, description: string) => {
    const item: SkillItem = {
      id: createId("skill"),
      name,
      description,
      enabled: true,
    };

    setSettings((prev) => ({ ...prev, skills: [item, ...prev.skills] }));
  };

  const toggleSkill = (id: string) => {
    setSettings((prev) => ({
      ...prev,
      skills: prev.skills.map((item) =>
        item.id === id ? { ...item, enabled: !item.enabled } : item,
      ),
    }));
  };

  const removeSkill = (id: string) => {
    setSettings((prev) => ({
      ...prev,
      skills: prev.skills.filter((item) => item.id !== id),
    }));
  };

  return {
    modelOptions,
    settings,
    setModelId,
    setTemperature,
    setMaxTokens,
    setProviderCredential,
    addMcpServer,
    toggleMcpServer,
    removeMcpServer,
    addSkill,
    toggleSkill,
    removeSkill,
  };
}
