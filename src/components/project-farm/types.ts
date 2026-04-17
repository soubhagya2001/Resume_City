export interface GithubProjectInfo {
  id: number;
  name: string;
  description: string;
  htmlUrl: string;
  languages: string[];
  commitCount: number;
  defaultBranch: string;
  updatedAt: string;
  stars: number;
}

export interface LanguageFieldData {
  language: string;
  projects: GithubProjectInfo[];
}