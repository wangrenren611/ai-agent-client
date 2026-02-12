export interface ModelOption {
  id: string;
  label: string;
  provider: string;
}

export interface McpServer {
  id: string;
  name: string;
  endpoint: string;
  enabled: boolean;
}

export interface SkillItem {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
}

export interface ProviderCredential {
  apiKey: string;
  baseURL?: string;
  endpointPath?: string;
}

export interface SystemSettings {
  modelId: string;
  temperature: number;
  maxTokens: number;
  providerCredentials: Record<string, ProviderCredential>;
  mcpServers: McpServer[];
  skills: SkillItem[];
}
