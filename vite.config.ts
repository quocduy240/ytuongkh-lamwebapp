import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(({ command }) => {
  return {
    define:
      command === 'build'
        ? { 'process.env.NODE_ENV': JSON.stringify('production') }
        : undefined,
    plugins: [
      react(),
      tailwindcss(),
      // Injects <link rel="preload" as="image"> for Hero slide 0 WebP (desktop + 800w mobile srcSet)
      // into dist/index.html so the browser fetches the LCP image at highest priority before JS executes.
      {
        name: 'inject-hero-lcp-preload',
        apply: 'build',
        transformIndexHtml: {
          order: 'post',
          handler(html, ctx) {
            const bundle = ctx.bundle;
            if (!bundle) {
              return html;
            }
            const assetFiles = Object.keys(bundle);
            const heroFull = assetFiles.find(
              (f) =>
                f.includes('hero_slide_infinite_build_1796448073080') &&
                !f.includes('-800w') &&
                f.endsWith('.webp')
            );
            const heroMobile = assetFiles.find(
              (f) =>
                f.includes('hero_slide_infinite_build_1796448073080-800w') &&
                f.endsWith('.webp')
            );
            if (!heroFull) {
              return html;
            }
            const fullHref = `/${heroFull.replace(/^\/+/, '')}`;
            const mobileHref = heroMobile ? `/${heroMobile.replace(/^\/+/, '')}` : null;
            return {
              html,
              tags: [
                {
                  tag: 'link',
                  attrs: {
                    rel: 'preload',
                    as: 'image',
                    type: 'image/webp',
                    href: fullHref,
                    ...(mobileHref
                      ? {
                          imagesrcset: `${mobileHref} 800w, ${fullHref} 1376w`,
                          imagesizes: '(max-width: 1024px) 100vw, 50vw',
                        }
                      : {}),
                    fetchpriority: 'high',
                  },
                  injectTo: 'head',
                },
              ],
            };
          },
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    build: {
      target: 'es2022',
      modulePreload: {
        resolveDependencies(_filename, deps) {
          return deps.filter((dep) => !dep.includes('vendor-firebase'));
        },
      },
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) {
              return 'vendor-firebase';
            }
            if (
              id.includes('node_modules/recharts') ||
              id.includes('node_modules/d3-') ||
              id.includes('node_modules/victory-vendor')
            ) {
              return 'vendor-recharts';
            }
            if (id.includes('node_modules/motion') || id.includes('node_modules/framer-motion')) {
              return 'vendor-motion';
            }
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/scheduler/')
            ) {
              return 'vendor-react';
            }
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
