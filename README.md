# 花销账单审查 · Spending Review

一款本地优先的个人记账 Web 应用（PWA）。支持手动记账、收据识别、分类管理、预算预警，以及中英文切换。

## 功能

- **手动记账**：金额、日期、商家、收入/支出、分类、备注。
- **收据识别（可选）**：拍照 / 上传图片 / 上传 PDF，通过 Claude 视觉识别自动判断支出/收入并匹配分类；未配置 API Key 时收据作为附件保存、手动填写。
- **首页概览**：净收入、本月收入/支出、预算使用（三重预警）。
- **账目筛选**：按类型（收入/支出）与时间（年份/月份/日期）筛选。
- **分类管理**：内置默认分类，支持自定义分类（含中英文名）。
- **中英文切换**：设置页一键切换界面语言。

## 隐私

- 所有账目数据保存在**本地浏览器**（IndexedDB），不上传任何服务器。
- API Key 仅保存在**本机浏览器**（localStorage），代码中不包含任何密钥；仅在上传收据识别时直接发送给 Anthropic API。

## 技术栈

React 18 · Vite 5 · TypeScript · Tailwind CSS · Dexie (IndexedDB) · vite-plugin-pwa · @anthropic-ai/sdk

## 运行

```bash
npm install
npm run dev        # 开发模式
npm run build      # 生产构建
npm run preview    # 预览生产构建
```

## 使用说明

1. 「记一笔」手动添加收支；「收据」上传收据自动识别。
2. 在「设置」里设定每月预算总额度，并可选填入 Anthropic API Key 以启用收据识别。
3. 在「设置」里切换中文 / English。
