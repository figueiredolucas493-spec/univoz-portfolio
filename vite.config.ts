import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const vercelHost = env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL;
  const input = env.UNI_PUBLIC_ORIGIN || env.APP_ORIGIN || env.RENDER_EXTERNAL_URL ||
    (vercelHost ? 'https://' + vercelHost : undefined) || env.URL;
  const url = input ? URL.parse(input) : null;
  const shareOrigin = url?.protocol === 'https:' && url.origin === input?.replace(/\/$/, '') ? url.origin : '';

  return {
    plugins: [
      react(),
      {
        name: 'univoz-share-image',
        transformIndexHtml(html) {
          const preview = html.replaceAll('content="/univoz-compartilhar.jpg"', `content="${shareOrigin}/univoz-compartilhar.jpg"`);
          return shareOrigin
            ? preview.replace('property="og:url" content="/"', `property="og:url" content="${shareOrigin}/"`)
            : preview;
        },
      },
    ],
    server: { port: 3000, strictPort: true, proxy: { '/api': 'http://127.0.0.1:8788' } },
  };
});
