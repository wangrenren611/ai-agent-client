export type ProviderId = "glm" | "minimax" | "kimi" | "deepseek";

export interface ProviderModel {
  id: string;
  provider: ProviderId;
  label: string;
  baseURL: string;
  endpointPath: string;
  model: string;
  maxTokens: number;
  contextWindow: number;
  features: string[];
  defaultTemperature?: number;
}

// Sourced from /Users/wrr/work/coding-agent/src/providers/registry/model-config.ts
export const PROVIDER_MODELS: ProviderModel[] = [
  {
    id: "glm-4.7",
    provider: "glm",
    label: "GLM-4.7",
    baseURL: "https://open.bigmodel.cn/api/paas/v4",
    endpointPath: "/chat/completions",
    model: "GLM-4.7",
    maxTokens: 8000,
    contextWindow: 200 * 1000,
    features: ["streaming", "function-calling", "vision"],
  },
  {
    id: "minimax-2.1",
    provider: "minimax",
    label: "MiniMax-2.1",
    baseURL: "https://api.minimaxi.com/v1",
    endpointPath: "/chat/completions",
    model: "MiniMax-M2.1",
    maxTokens: 8000,
    contextWindow: 200 * 1000,
    features: ["streaming", "function-calling"],
  },
  {
    id: "kimi-k2.5",
    provider: "kimi",
    label: "Kimi K2.5",
    baseURL: "https://api.moonshot.cn/v1",
    endpointPath: "/chat/completions",
    model: "kimi-k2.5",
    maxTokens: 8000,
    contextWindow: 200 * 1000,
    features: ["streaming", "function-calling", "reasoning"],
    defaultTemperature: 0.6,
  },
  {
    id: "deepseek-chat",
    provider: "deepseek",
    label: "DeepSeek Chat",
    baseURL: "https://api.deepseek.com/v1",
    endpointPath: "/chat/completions",
    model: "deepseek-chat",
    maxTokens: 8000,
    contextWindow: 128 * 1000,
    features: ["streaming", "function-calling"],
  },
];

export function getProviderModel(modelId: string): ProviderModel {
  const model = PROVIDER_MODELS.find((item) => item.id === modelId);
  if (!model) {
    return PROVIDER_MODELS[0];
  }
  return model;
}

