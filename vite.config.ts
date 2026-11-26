import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages 项目站点的路径是 /<repo>/，本仓库名为 "Bookkeeping"，故为 /Bookkeeping/。
// 本地开发保持 base "/"；GitHub Actions 部署时设置 GH_PAGES=true。
const base = process.env.GH_PAGES === 'true' ? '/Bookkeeping/' : '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globIgnores: ['**/scan-v1/**'],
        runtimeCaching: [{
          urlPattern: ({ url }) => url.origin === self.location.origin && url.pathname.includes('/scan-v1/'),
          handler: 'CacheFirst',
          options: { cacheName: 'receipt-scan-v1', cacheableResponse: { statuses: [200] } },
        }],
      },
      manifest: {
        name: '花销账单审查',
        short_name: '花销账单',
        description: '个人花销与收入记账、收据审查',
        theme_color: '#059669',
        background_color: '#f9fafb',
        display: 'standalone',
        start_url: base,
        lang: 'zh-CN',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        ],
      },
    }),
  ],
});
