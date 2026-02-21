import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // Ollama default: 11434. OpenClaw gateway default: 3000.
  const gatewayUrl = env.OPENCLAW_GATEWAY_URL || 'http://localhost:11434';

  return {
    plugins: [react()],
    server: {
      proxy: {
        // /api/v1/chat/completions → http://localhost:3000/v1/chat/completions
        '/api': {
          target: gatewayUrl,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, ''),
        },
      },
    },
  };
});
