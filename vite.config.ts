import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { promises as fs } from 'node:fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

function createGithubProjectsCachePlugin() {
  const cacheFilePath = path.resolve(__dirname, './src/components/project-farm/githubData.json');

  const sendJson = (res: { statusCode: number; setHeader: (name: string, value: string) => void; end: (data?: string) => void }, status: number, data: unknown) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(data));
  };

  const readRequestBody = async (req: AsyncIterable<string | Buffer>) => {
    const chunks: Buffer[] = [];

    for await (const chunk of req) {
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
    }

    return Buffer.concat(chunks).toString('utf-8');
  };

  const middleware = async (
    req: {
      method?: string;
      url?: string;
      [Symbol.asyncIterator](): AsyncIterator<string | Buffer>;
    },
    res: {
      statusCode: number;
      setHeader: (name: string, value: string) => void;
      end: (data?: string) => void;
    },
    next: () => void,
  ) => {
    if (!req.url?.startsWith('/api/github-projects-cache')) {
      next();
      return;
    }

    if (req.method === 'GET') {
      const requestedUsername = new URL(req.url, 'http://localhost').searchParams.get('username')?.trim();

      let payload: unknown = { username: '', cachedAt: '', projects: [] };
      try {
        const fileText = await fs.readFile(cacheFilePath, 'utf-8');
        if (fileText.trim().length > 0) {
          payload = JSON.parse(fileText) as unknown;
        }
      } catch {
        payload = { username: '', cachedAt: '', projects: [] };
      }

      if (!payload || typeof payload !== 'object' || !Array.isArray((payload as { projects?: unknown }).projects)) {
        payload = { username: '', cachedAt: '', projects: [] };
      }

      const typedPayload = payload as { username?: string; cachedAt?: string; projects: unknown[] };
      if (
        requestedUsername &&
        typedPayload.username &&
        typedPayload.username.toLowerCase() !== requestedUsername.toLowerCase()
      ) {
        sendJson(res, 200, { username: requestedUsername, cachedAt: '', projects: [] });
        return;
      }

      sendJson(res, 200, {
        username: typedPayload.username ?? '',
        cachedAt: typedPayload.cachedAt ?? '',
        projects: typedPayload.projects,
      });
      return;
    }

    if (req.method === 'PUT') {
      try {
        const body = await readRequestBody(req);
        if (!body.trim()) {
          sendJson(res, 400, { error: 'Request body is empty.' });
          return;
        }

        const payload = JSON.parse(body) as { username?: unknown; cachedAt?: unknown; projects?: unknown };
        if (!Array.isArray(payload.projects)) {
          sendJson(res, 400, { error: 'Invalid payload. projects must be an array.' });
          return;
        }

        const normalizedPayload = {
          username: typeof payload.username === 'string' ? payload.username : '',
          cachedAt: typeof payload.cachedAt === 'string' ? payload.cachedAt : '',
          projects: payload.projects,
        };

        await fs.writeFile(cacheFilePath, `${JSON.stringify(normalizedPayload, null, 2)}\n`, 'utf-8');

        res.statusCode = 204;
        res.end();
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to write githubData.json';
        sendJson(res, 500, { error: message });
        return;
      }
    }

    sendJson(res, 405, { error: 'Method Not Allowed' });
  };

  return {
    name: 'github-projects-cache-file-plugin',
    configureServer(server: { middlewares: { use: (handler: typeof middleware) => void } }) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server: { middlewares: { use: (handler: typeof middleware) => void } }) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    base: '/Resume_City/',
    plugins: [react(), tailwindcss(), createGithubProjectsCachePlugin()],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
