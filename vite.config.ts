import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
// Plain ESM module shared with the production server (types in server/ai.d.mts).
import { createAiHandler } from './server/ai.mjs';

/** Mounts the AI proxy in dev and preview. Keys come from .env and stay on the server. */
function aiProxy(env: Record<string, string>): Plugin {
  const handler = createAiHandler(env);
  return {
    name: 'nyxoria-ai-proxy',
    configureServer(server) {
      server.middlewares.use(handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler);
    },
  };
}

// base './' keeps the build portable for any private static host or sub-path.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), aiProxy({ ...process.env, ...loadEnv(mode, process.cwd(), 'AI_') } as Record<string, string>)],
}));
