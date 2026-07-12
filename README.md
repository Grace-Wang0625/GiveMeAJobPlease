# 求职岗位管理 Chrome 插件原型

一个本地优先的求职岗位管理工具。当前版本打包为 Chrome Extension Manifest V3，包含插件 Popup、网页岗位捕捉、以及完整 Dashboard 管理界面。

本项目不连接 Supabase、邮箱、OpenAI API，也不会把网页内容发送到远程服务。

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

- Popup 只负责快速识别、捕捉当前网页、打开 Dashboard。
- Dashboard 是完整管理界面，支持新增、编辑、删除、撤销、筛选、搜索、招聘流程和面试速记。
- 手动新增岗位时，岗位链接可以不填。
- 网页捕捉岗位时，岗位链接必须保留，因为它来自当前标签页 URL。
- 自动检测只会提示“疑似岗位页面”，不会自动创建正式岗位。

## 已知限制

- 网页识别使用本地启发式规则，不使用 AI，因此复杂页面可能识别不完整。
- `chrome://`、Chrome 设置页、内置 PDF 页面等不允许 Content Script 运行，只能手动新增。
- 当前不支持 Chrome Web Store 发布流程。
