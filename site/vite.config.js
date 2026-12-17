import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Served from https://oneclicklisting.pages.dev (Cloudflare Pages, static only: no Workers usage).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const gsv = env.GOOGLE_SITE_VERIFICATION || '';
  return {
    base: '/',
    plugins: [react(), tailwindcss(), {
      name: 'site-verification',
      // Set GOOGLE_SITE_VERIFICATION (repo variable in Actions, or .env locally) to add the Search Console tag.
      transformIndexHtml: html => html.replace('<!--google-site-verification-->',
        gsv ? `<meta name="google-site-verification" content="${gsv.replace(/"/g, '')}" />` : ''),
    }],
  };
});
