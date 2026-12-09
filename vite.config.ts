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
        name: 'univoz-share-page',
        transformIndexHtml(html) {
          return shareOrigin
            ? html.replace(/(content|href)="\/(compartilhar\.html|univoz-compartilhar\.jpg)"/g, `$1="${shareOrigin}/$2"`)
            : html;
        },
        generateBundle: {
          order: 'post',
          handler(_options, bundle) {
            const index = bundle['index.html'];
            if (index?.type !== 'asset') throw new Error('O HTML do UniVoz não foi gerado.');
            this.emitFile({ type: 'asset', fileName: 'compartilhar.html', source: index.source });
          },
        },
      },
    ],
    server: { port: 3000, strictPort: true, proxy: { '/api': 'http://127.0.0.1:8788' } },
  };
});
