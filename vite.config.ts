import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages 项目站点的路径是 /<repo>/，本仓库名为 "-"，故为 /-/。
// 本地开发保持 base "/"；GitHub Actions 部署时设置 GH_PAGES=true。
const base = process.env.GH_PAGES === 'true' ? '/-/' : '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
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
          { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
    }),
  ],
});
