# 求职岗位管理 Chrome 插件原型

一个本地优先的求职岗位管理工具。当前版本打包为 Chrome Extension Manifest V3，包含插件 Popup、网页岗位捕捉、以及完整 Dashboard 管理界面。

本项目不连接 Supabase、Gmail API 或浏览器邮箱 OAuth。DeepSeek API Key 由用户在插件弹窗中手动填写，并只保存到本地浏览器。

## 技术栈

- React
- TypeScript
- Vite
- Tailwind CSS

## 安装

```bash
npm install
```

## 本地运行

```bash
npm run dev
```

启动后在浏览器打开终端显示的本地地址，通常是 `http://localhost:5173/`。本地开发模式会回退使用 `localStorage`。

## DeepSeek API Key

首次使用 AI 识别时：

1. 点击 Chrome 插件图标
2. 在弹窗中粘贴 DeepSeek API Key
3. 点击“保存 Key”
4. 之后可以在同一个位置覆盖更新 Key

Key 会保存到 `chrome.storage.local`。这适合个人本机使用；如果要发布给其他人，建议改成服务端代理方式，避免把 Key 放在浏览器本地。

## 检查与构建

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

构建后 `dist/` 是可以在 Chrome 中加载的扩展目录，里面包含：

- `manifest.json`
- `popup.html`
- `index.html`，完整岗位管理 Dashboard
- `assets/background.js`
- `assets/content.js`
- 其他静态资源

## 在 Chrome 中加载扩展

1. 运行 `npm install`
2. 运行 `npm run build`
3. 打开 Chrome
4. 进入 `chrome://extensions`
5. 开启“开发者模式”
6. 点击“加载已解压的扩展程序”
7. 选择本项目的 `dist` 目录
8. 固定插件图标
9. 打开一个真实招聘页面
10. 点击插件，测试“检查并记录”或“记录当前页面”
11. 点击“打开岗位管理”，确认岗位已进入 Dashboard

修改代码后，需要重新运行 `npm run build`，再到 `chrome://extensions` 点击刷新插件。

## 数据存储

插件环境使用 `chrome.storage.local` 保存岗位数据。Popup、Content Script 和 Dashboard 通过统一存储与消息流程协作，不分别维护数据。

本地网页开发模式保留 `localStorage` 适配器，方便 `npm run dev` 调试。首次运行插件时，如果当前扩展页面环境里存在旧 `localStorage` 数据，会尝试迁移到 `chrome.storage.local`；浏览器普通网页源下的历史 `localStorage` 无法被扩展页面直接读取。

## 使用说明

- Popup 里有一个本地 Key 设置区，以及两个 AI 入口：
  - “识别岗位”：用于招聘详情页，生成岗位草稿。
  - “识别当前邮件”：用于网页邮箱里的单封招聘邮件，提取招聘流程并匹配已有岗位。
- “本地新增岗位”在疑似岗位页会使用本地启发式规则生成草稿，在其他页面会打开空白新增表单，不调用 AI。
- Dashboard 是完整管理界面，支持新增、编辑、删除、撤销、筛选、搜索、招聘流程和面试速记。
- 手动新增岗位时，岗位链接可以不填。
- 网页捕捉岗位时，岗位链接必须保留，因为它来自当前标签页 URL。
- 自动检测只会提示“疑似岗位页面”，不会自动创建正式岗位。

## 已知限制

- 本地网页岗位捕捉使用启发式规则，因此复杂页面可能识别不完整；需要更准时请用“识别岗位”。
- AI 岗位识别和邮件识别需要先在插件弹窗中保存 DeepSeek API Key。
- `chrome://`、Chrome 设置页、内置 PDF 页面等不允许 Content Script 运行，只能手动新增。
- 当前不支持 Chrome Web Store 发布流程。
