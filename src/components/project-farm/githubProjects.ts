import type { GithubProjectInfo } from './types';

interface GithubRepoResponse {
  id: number;
  name: string;
  description: string | null;
  html_url: string;
  default_branch: string;
  updated_at: string;
  stargazers_count: number;
  language: string | null;
  fork: boolean;
}

interface GithubProjectsCacheFile {
  username: string;
  cachedAt: string;
  projects: GithubProjectInfo[];
}

interface OpfsFileWriter {
  write: (data: string) => Promise<void>;
  close: () => Promise<void>;
}

interface OpfsFileHandle {
  getFile: () => Promise<File>;
  createWritable: () => Promise<OpfsFileWriter>;
}

interface OpfsRootDirectory {
  getFileHandle: (name: string, options?: { create?: boolean }) => Promise<OpfsFileHandle>;
}

type StorageManagerWithDirectory = StorageManager & {
  getDirectory?: () => Promise<OpfsRootDirectory>;
};

const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_ACCEPT = 'application/vnd.github+json';
const GITHUB_TOKEN = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_GITHUB_TOKEN;
const JSON_CACHE_PREFIX = 'github-projects';
const LOCAL_CACHE_PREFIX = 'project-farm-cache';

function cacheFileNameForUsername(username: string) {
  const safeUsername = username.trim().toLowerCase().replace(/[^a-z0-9_-]+/gi, '-');
  return `${JSON_CACHE_PREFIX}-${safeUsername || 'user'}.json`;
}

function localStorageKey(fileName: string) {
  return `${LOCAL_CACHE_PREFIX}:${fileName}`;
}

function isValidProjectEntry(value: unknown): value is GithubProjectInfo {
  if (!value || typeof value !== 'object') return false;

  const candidate = value as Partial<GithubProjectInfo>;
  return (
    typeof candidate.id === 'number' &&
    typeof candidate.name === 'string' &&
    typeof candidate.description === 'string' &&
    typeof candidate.htmlUrl === 'string' &&
    Array.isArray(candidate.languages) &&
    candidate.languages.every((language) => typeof language === 'string') &&
    typeof candidate.commitCount === 'number' &&
    typeof candidate.defaultBranch === 'string' &&
    typeof candidate.updatedAt === 'string' &&
    typeof candidate.stars === 'number'
  );
}

async function getOpfsRootDirectory() {
  if (typeof navigator === 'undefined') return null;

  const storage = navigator.storage as StorageManagerWithDirectory | undefined;
  if (!storage?.getDirectory) return null;

  try {
    return await storage.getDirectory();
  } catch {
    return null;
  }
}

async function readCacheFileText(fileName: string) {
  const opfsRoot = await getOpfsRootDirectory();
  if (opfsRoot) {
    try {
      const fileHandle = await opfsRoot.getFileHandle(fileName);
      const file = await fileHandle.getFile();
      const text = await file.text();
      if (text.trim().length > 0) return text;
    } catch {
      // Fall through to localStorage fallback.
    }
  }

  if (typeof window !== 'undefined') {
    try {
      const cached = window.localStorage.getItem(localStorageKey(fileName));
      if (cached && cached.trim().length > 0) return cached;
    } catch {
      // No-op if storage is unavailable.
    }
  }

  return null;
}

async function writeCacheFileText(fileName: string, text: string) {
  const opfsRoot = await getOpfsRootDirectory();
  if (opfsRoot) {
    try {
      const fileHandle = await opfsRoot.getFileHandle(fileName, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(text);
      await writable.close();
    } catch {
      // Continue to localStorage fallback.
    }
  }

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(localStorageKey(fileName), text);
    } catch {
      // No-op if storage is unavailable.
    }
  }
}

function parseCachedProjects(payload: string, username: string) {
  try {
    const parsed = JSON.parse(payload) as Partial<GithubProjectsCacheFile>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.username && parsed.username.toLowerCase() !== username.toLowerCase()) return null;
    if (!Array.isArray(parsed.projects) || parsed.projects.length === 0) return null;

    const validProjects = parsed.projects.filter(isValidProjectEntry);
    return validProjects.length > 0 ? validProjects : null;
  } catch {
    return null;
  }
}

async function readCachedProjects(username: string) {
  const fileName = cacheFileNameForUsername(username);
  const payload = await readCacheFileText(fileName);
  if (!payload) return null;

  return parseCachedProjects(payload, username);
}

async function writeCachedProjects(username: string, projects: GithubProjectInfo[]) {
  const fileName = cacheFileNameForUsername(username);
  const payload: GithubProjectsCacheFile = {
    username,
    cachedAt: new Date().toISOString(),
    projects,
  };

  await writeCacheFileText(fileName, JSON.stringify(payload, null, 2));
}

function buildGithubHeaders(useToken = true) {
  return {
    Accept: GITHUB_ACCEPT,
    ...(useToken && GITHUB_TOKEN ? { Authorization: `Bearer ${GITHUB_TOKEN}` } : {}),
  };
}

async function readGithubError(response: Response, url: string) {
  try {
    const payload = (await response.json()) as { message?: string; documentation_url?: string };
    const message = payload?.message ?? 'Unknown GitHub API error';
    const docs = payload?.documentation_url ? ` (${payload.documentation_url})` : '';
    return `${message}${docs} [${response.status}] for ${url}`;
  } catch {
    return `GitHub request failed (${response.status}) for ${url}`;
  }
}

async function fetchGithubResponse(url: string) {
  const firstTry = await fetch(url, { headers: buildGithubHeaders(true) });
  if (firstTry.ok) return firstTry;

  // If token is invalid/expired or blocked, retry unauthenticated before failing.
  if (GITHUB_TOKEN && (firstTry.status === 401 || firstTry.status === 403)) {
    const fallbackTry = await fetch(url, { headers: buildGithubHeaders(false) });
    if (fallbackTry.ok) return fallbackTry;
    throw new Error(await readGithubError(fallbackTry, url));
  }

  throw new Error(await readGithubError(firstTry, url));
}

function parseLastPageFromLinkHeader(linkHeader: string | null) {
  if (!linkHeader) return null;
  const lastMatch = linkHeader.match(/<[^>]*[?&]page=(\d+)[^>]*>;\s*rel="last"/i);
  if (!lastMatch) return null;

  const parsed = Number(lastMatch[1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

async function fetchJson<T>(url: string) {
  const response = await fetchGithubResponse(url);

  return response.json() as Promise<T>;
}

async function fetchOwnedRepositories(username: string) {
  const initialUrl = `${GITHUB_API_BASE}/users/${username}/repos?sort=updated&per_page=100&type=owner&page=1`;
  const firstResponse = await fetchGithubResponse(initialUrl);

  const firstPage = (await firstResponse.json()) as GithubRepoResponse[];
  const allRepos = [...firstPage];

  const lastPage = parseLastPageFromLinkHeader(firstResponse.headers.get('link'));
  if (!lastPage || lastPage <= 1) {
    return allRepos.filter((repo) => !repo.fork);
  }

  const remainingRequests = Array.from({ length: lastPage - 1 }).map((_, index) => {
    const page = index + 2;
    return fetchJson<GithubRepoResponse[]>(
      `${GITHUB_API_BASE}/users/${username}/repos?sort=updated&per_page=100&type=owner&page=${page}`,
    );
  });

  const remainingPages = await Promise.allSettled(remainingRequests);
  remainingPages.forEach((result) => {
    if (result.status !== 'fulfilled') return;
    const pageRepos = result.value;
    allRepos.push(...pageRepos);
  });

  return allRepos.filter((repo) => !repo.fork);
}

async function fetchLanguages(username: string, repo: string, fallbackLanguage: string | null) {
  try {
    const languageMap = await fetchJson<Record<string, number>>(
      `${GITHUB_API_BASE}/repos/${username}/${encodeURIComponent(repo)}/languages`,
    );

    const languageList = Object.keys(languageMap);
    if (languageList.length > 0) return languageList;
  } catch {
    // Fall through to fallback language.
  }

  return fallbackLanguage ? [fallbackLanguage] : ['Other'];
}

async function fetchCommitCount(username: string, repo: string, branch: string) {
  const commitsUrl = `${GITHUB_API_BASE}/repos/${username}/${encodeURIComponent(repo)}/commits?sha=${encodeURIComponent(branch)}&per_page=1`;

  try {
    const response = await fetchGithubResponse(commitsUrl);

    const lastPage = parseLastPageFromLinkHeader(response.headers.get('link'));
    if (lastPage && lastPage > 0) return lastPage;

    const firstCommits = (await response.json()) as unknown[];
    return Array.isArray(firstCommits) ? Math.max(1, firstCommits.length) : 1;
  } catch {
    return 1;
  }
}

export async function fetchGithubProjects(username: string): Promise<GithubProjectInfo[]> {
  const cachedProjects = await readCachedProjects(username);
  if (cachedProjects) {
    return cachedProjects;
  }

  const repos = await fetchOwnedRepositories(username);

  const projects: GithubProjectInfo[] = [];

  // Avoid burst rate-limit errors by batching per-repo detail calls.
  for (let i = 0; i < repos.length; i += 6) {
    const chunk = repos.slice(i, i + 6);
    const chunkResults = await Promise.all(
      chunk.map(async (repo) => {
        const [languages, commitCount] = await Promise.all([
          fetchLanguages(username, repo.name, repo.language),
          fetchCommitCount(username, repo.name, repo.default_branch || 'main'),
        ]);

        return {
          id: repo.id,
          name: repo.name,
          description: repo.description ?? 'No description provided.',
          htmlUrl: repo.html_url,
          languages,
          commitCount,
          defaultBranch: repo.default_branch || 'main',
          updatedAt: repo.updated_at,
          stars: repo.stargazers_count,
        } satisfies GithubProjectInfo;
      }),
    );

    projects.push(...chunkResults);
  }

  const sortedProjects = projects.sort((a, b) => b.commitCount - a.commitCount);
  await writeCachedProjects(username, sortedProjects);

  return sortedProjects;
}