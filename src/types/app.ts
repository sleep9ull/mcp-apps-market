export type CategoryId =
  | "git-review"
  | "telemetry"
  | "workspace"
  | "editor-preview"
  | "workflow"
  | "mobile-qa";

export type SurfaceType = "aux_pane" | "inline" | "global";

export type Platform = "macos" | "windows" | "linux";

export interface McpAppEntry {
  id: string;
  owner: string;
  repo: string;
  name: string;
  pluginName: string;
  tagline: string;
  taglineZh: string;
  description: string;
  category: CategoryId;
  surfaces: SurfaceType[];
  platforms: Platform[];
  tags: string[];
  featured?: boolean;
  verified?: boolean;
  repoUrl: string;
  homepageUrl?: string;
  defaultBranch: string;
  language: string;
  license: string;
  stars: number;
  forks: number;
  updatedAt: string;
  latestRelease?: string | null;
  hasInstallScript: boolean;
  installCommand: string;
  cloneCommand: string;
  logoUrl?: string | null;
  previewUrl?: string | null;
}

export interface RegistryDocument {
  schemaVersion: number;
  updatedAt: string;
  count: number;
  apps: McpAppEntry[];
}

export interface InspectResult {
  repo: string;
  repoExists: boolean;
  hasPluginJson: boolean;
  hasMcpConfig: boolean;
  hasInstallScript: boolean;
  alreadyListed: boolean;
  checks: {
    hasReadme: boolean;
    hasLicense: boolean;
    hasRelease: boolean;
    hasLogo: boolean;
    hasPreview: boolean;
  };
  pluginJson?: {
    name?: string;
    description?: string;
    version?: string;
  } | null;
  suggestedEntry?: McpAppEntry;
  error?: string;
}

export interface ReadmeResponse {
  repo: string;
  branch: string;
  filename: string;
  markdown: string;
  hasZh: boolean;
}
