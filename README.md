# 求职岗位管理 Chrome Extension

一个本地优先的求职岗位管理工具。当前版本打包为 Chrome Extension Manifest V3，包含插件 Popup、网页岗位捕捉、以及完整 Dashboard 管理界面。

本项目不连接 Supabase、Gmail API 或浏览器邮箱 OAuth。DeepSeek API Key 由用户在插件弹窗中手动填写，并只保存到本地浏览器。发布包默认不包含任何岗位记录。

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

Key 会保存到 `chrome.storage.local`，不会被导出到备份文件。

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

## 从 GitHub Release 安装

如果你不想通过 Chrome Web Store，也可以从 GitHub Release 下载构建包安装：

1. 打开本项目的 GitHub Releases 页面。
2. 下载最新版本的扩展 ZIP，例如 `job-tracker-extension-v0.1.0.zip`。
3. 解压 ZIP。
4. 打开解压后的文件夹，确认第一层可以直接看到 `manifest.json`。
5. 打开 Chrome，进入 `chrome://extensions`。
6. 开启右上角“开发者模式”。
7. 点击“加载已解压的扩展程序”。
8. 选择刚才解压后、包含 `manifest.json` 的目录。
9. 固定插件图标并开始使用。

注意：不要选择外层下载目录，也不要选择还没解压的 ZIP。Chrome 需要加载的是包含 `manifest.json` 的文件夹。

## 在 Chrome 中加载扩展

1. 运行 `npm install`
2. 运行 `npm run build`
3. 打开 Chrome
4. 进入 `chrome://extensions`
5. 开启“开发者模式”
6. 点击“加载已解压的扩展程序”
7. 选择本项目的 `dist` 目录
8. 固定插件图标
9. 打开一个招聘页面或网页邮箱中的招聘邮件
10. 点击插件，测试“识别岗位”“识别当前邮件”或“本地新增岗位”
11. 点击“打开岗位管理”，确认岗位已进入 Dashboard

修改代码后，需要重新运行 `npm run build`，再到 `chrome://extensions` 点击刷新插件。

## 通过 GitHub Release 升级

升级前建议先备份：

1. 打开扩展的 Dashboard。
2. 进入“设置”。
3. 点击“导出全部数据”，保存 JSON 备份。
4. 下载新版 Release ZIP 并解压。
5. 在 `chrome://extensions` 中删除旧版扩展，或点击旧扩展的“重新加载”并选择新版目录。
6. 如果 Chrome 分配了新的扩展 ID，旧数据不会自动出现在新版里；请进入“设置”并使用“导入备份”恢复数据。

为了最大限度避免数据丢失，每次升级前都先导出备份。岗位数据默认只在当前 Chrome Profile 的 `chrome.storage.local` 中，Chrome 不会把它同步到其他 Profile。

## 数据存储

插件环境使用 `chrome.storage.local` 保存岗位数据、招聘流程、面试笔记、面试草稿和本地设置。每个 Chrome Profile 和每个扩展安装都有独立的 local storage。

本地网页开发模式保留 `localStorage` 适配器，方便 `npm run dev` 调试。首次安装发布版扩展时不会内置任何岗位数据。

统一数据访问层位于：

- `src/utils/jobStorage.ts`
- `src/utils/backupData.ts`
- `src/utils/interviewNoteDraftStorage.ts`

## 数据导出、导入和清空

Dashboard 顶部进入“设置”，可以：

- 导出全部数据：生成 JSON 备份文件
- 导入备份：支持合并或覆盖
- 清空全部本地数据：需要二次确认

导出 JSON 包含：

- `schemaVersion`
- `exportedAt`
- `applications`
- `processes`
- `notes`
- `drafts`
- `settings`

招聘流程和正式面试笔记当前随 `applications` 一起导出；`processes` 和 `notes` 作为兼容字段保留为空数组。

## Manifest V3 权限

当前 `public/manifest.json` 只声明运行所需权限：

- `storage`：保存岗位、流程、笔记、草稿和设置到 `chrome.storage.local`
- `activeTab`：用户点击插件时读取当前标签页内容
- `scripting`：用户主动点击识别时临时注入 content script
- `tabs`：打开或聚焦 Dashboard，并读取当前活动标签页 URL

Host permission：

- `https://api.deepseek.com/*`：用户主动点击 AI 识别时调用 DeepSeek API

不申请 `history`、`cookies`、`webRequest`、`chrome.storage.sync` 或广泛的网页 host permissions。

## 隐私

隐私政策见 [PRIVACY.md](./PRIVACY.md)。

简要说明：所有求职记录、招聘流程、面试笔记及草稿默认仅保存在当前用户的本地浏览器中。本插件不会将这些数据上传至服务器，不出售、不共享用户数据，也不用于广告投放。

公开发布包默认不包含任何开发者个人岗位记录、面试笔记、草稿、私人备份 JSON 或本地数据库文件。

## GitHub Pages 隐私政策页面

Chrome Web Store 需要一个可公开访问的隐私政策 URL。本项目根目录提供了纯 HTML 页面：

- `privacy.html`

当前仓库 remote 推断为：

- GitHub 用户名：`Grace-Wang0625`
- 仓库名：`GiveMeAJobPlease`

如果使用 GitHub Pages，最终隐私政策 URL 应为：

```text
https://Grace-Wang0625.github.io/GiveMeAJobPlease/privacy.html
```

如果你的 GitHub 用户名或仓库名发生变化，请把 URL 中的两段替换为实际值：

```text
https://<github-username>.github.io/<repository-name>/privacy.html
```

开启 GitHub Pages：

1. 将 `privacy.html` 提交并 push 到 GitHub。
2. 打开 GitHub 仓库页面。
3. 进入 `Settings`。
4. 左侧进入 `Pages`。
5. 在 `Build and deployment` 中选择 `Deploy from a branch`。
6. Branch 选择 `main`，目录选择 `/root`。
7. 点击 `Save`。
8. 等待 GitHub Pages 部署完成。
9. 打开上面的 `privacy.html` URL，确认页面可以访问。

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
## Chrome Web Store 发布步骤

1. 确认 `src/data/jobs.ts` 为空数组。
2. 运行 `npm run lint && npm run typecheck && npm run test && npm run build`。
3. 检查 `dist/manifest.json` 只包含必要权限。
4. 检查 `dist` 中不包含真实岗位关键词或私人邮箱。
5. 将 `dist/` 压缩为 zip。
6. 登录 Chrome Web Store Developer Dashboard。
7. 新建或更新扩展，上传 zip。
8. 填写隐私政策、权限说明、截图和描述。
9. 提交审核。

## GitHub Release 打包步骤

1. 运行 `npm run build`。
2. 确认 `dist/manifest.json` 存在。
3. 在 `dist` 目录内部压缩文件，确保 ZIP 解压后第一层直接包含 `manifest.json`：

```bash
cd dist
zip -r ../job-tracker-extension-v0.1.0.zip .
```

4. 将生成的 `job-tracker-extension-v0.1.0.zip` 上传到 GitHub Release。
5. 不要把整个项目源码、`node_modules`、外层 `dist` 文件夹或私人备份文件放进 Release ZIP。
