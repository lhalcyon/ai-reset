# ResetPulse — AI 御三家重置与福利日历

> 追踪 **OpenAI / Anthropic / Google** 的额度重置、手动重置卡、定期多倍福利、赠金额度、限时解锁与周期顺延规则。
> 纯静态 **GitHub Pages** 托管 + **每 1 小时 GitHub Actions 云端自动巡检**，统计自 **2026-12** 起步，\$0 维护成本。

## 核心特性

- **现代玻璃主题（日 / 夜模式）**：极简图标化日历卡片（厂家 SVG Logo + 重置形式图标 + 顺延判定图标），完美支持同日多厂家叠加，点击展开物理票券式详情面板。
- **4 语言完整国际化**：支持 **简体中文 / 繁體中文 / English / 日本語**，自动识别浏览器语言。
- **动态时区联动**：默认自动读取访客本地时区，支持一键切换 UTC / 北京 / 东京 / 美西 PT / 美东 ET / 伦敦等，跨日事件实时重算日历落点。
- **6 大重置与福利类型 + 5 种顺延判定**：
  - 形式：`额度重置` / `手动重置卡` / `多倍福利（支持周期循环）` / `独立赠金` / `限时免费解锁` / `周期政策变更`
  - 顺延：`锁定不顺延` / `重置后顺延` / `滑动窗口顺延` / `定期循环` / `独立池不改周期`
- **实用工具内置**：常规重置周期速查表、纯本地（`localStorage`）个人重置倒计时助手、自动生成的 `.ics` 日历订阅文件（`calendar.ics` 及三家独立 `.ics`）。

---

## 3 步部署到 GitHub Pages（零成本云端每小时自动更新）

### 1. 推送仓库到 GitHub（Public 公开仓库）
将本项目推送到你的 GitHub 仓库（公开仓库的 GitHub Pages 与 GitHub Actions 均完全免费、不计分钟数）。
可顺手把 `data/meta.json` 里的 `repoUrl` 改成你的实际仓库地址。

### 2. 开启 GitHub Pages
进入仓库 `Settings → Pages → Build and deployment → Source`，选择 **GitHub Actions**。
推送到 `main` 分支后，`.github/workflows/deploy.yml` 会自动校验数据、生成 `.ics` 并发布站点。

### 3. 开启每小时云端自动巡检（\$0，不用开电脑）
进入仓库 `Settings → Actions → General → Workflow permissions`，勾选：
- **Read and write permissions**
- **Allow GitHub Actions to create and approve pull requests**

之后 `.github/workflows/sync-radar.yml` 会**每 1 小时自动在云端运行**：
- **默认零配置（方案 A-2）**：直接复用仓库自带的 `GITHUB_TOKEN` 调用 **GitHub Models 免费层**，不花钱、不绑卡、无需任何外部 API Key；没抓到疑似新动态时 0 次模型调用直接退出。
- **可选升级（Gemini API / 联网搜索）**：
  - 如想改用 Gemini API，在 `Settings → Secrets and variables → Actions → Secrets` 添加 `GEMINI_API_KEY`。
  - 如绑了结算账号并想启用 Gemini 原生 Google Search Grounding，在 `Variables` 添加 `ENABLE_GEMINI_SEARCH=true`。
- **合并策略**：默认发现新事件时自动开 **Pull Request**（收到通知点一下 Merge 即可上线）；若想彻底免点 Merge，可在 `Variables` 添加 `AUTO_MERGE_EVENTS=true`。
- **手机端快捷投稿**：提交本仓库自带的 Issue 表单并打上 `approved` 标签，`issue-to-pr.yml` 会自动翻译 4 国语言并生成 PR。

---

## 本地开发命令

```bash
npm install
npm run dev          # 启动本地开发服务器
npm run validate     # 校验 data/*.json 与 data/events/*.json
npm run generate-ics # 生成 public/calendar*.ics
npm run build        # 完整校验 + 生成 .ics + TypeScript 检查 + 生产打包
```
