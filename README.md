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

### 3. 全自动云端每小时巡检与上线（\$0，不用开电脑，不用点 Merge）
进入仓库 `Settings → Actions → General → Workflow permissions`，确认已开启 **Read and write permissions**（我们已采用**纯官方 + 核心负责人白名单**数据源，不再抓取陌生人论坛贴，因此默认全自动提交并触发 GitHub Pages 重新部署）。

- **白名单信源管理**：所有监控源集中在 [data/sources.json](data/sources.json)（共 31 个：OpenAI / Anthropic / Google 官方状态页、官方博客 RSS、CLI Releases、3 路公开 Google News RSS 兜底源，以及 21 个官方与核心负责人 X 账号，含 Codex `@thsottiaux`、Antigravity `@_mohansolo` 等，通过多组可用公开 X RSS 镜像自动故障切换）。以后想增删某个负责人账号，直接改这个 JSON 即可。
- **零配置免费引擎（方案 A-2）**：默认直接复用仓库自带的 `GITHUB_TOKEN` 调用 **GitHub Models 免费层**，\$0、不绑卡；没发现新公告时 0 次模型调用直接退出。
- **全自动发布闭环**：一旦监测到官方/负责人宣布重置、重置卡或定期多倍福利 → 自动校验并翻译 4 国语言 → 自动提交至 `main` → 自动串联调用 `deploy.yml` 刷新 GitHub Pages 与 `.ics` 订阅。
- **完全隔离陌生人 PR**：别人提的 Pull Request 永远不会被自动合并；别人提的 Issue 也必须由你本人贴上 `approved` 标签才会生成 PR。
- **可选增强（在 Repository Secrets / Variables 配置）**：
  - Secrets 添加 `GEMINI_API_KEY`：切用 Gemini API；
  - Variables 添加 `ENABLE_GEMINI_SEARCH=true`：开启 Gemini 原生联网搜索（仅限白名单官方与负责人账号）；
  - Variables 添加 `RSSHUB_BASE_URL`：如你有自建 RSSHub，可填自己的实例地址进一步提升 X 抓取稳定性。

---

## 本地开发命令

```bash
npm install
npm run dev          # 启动本地开发服务器
npm run validate     # 校验 data/*.json 与 data/events/*.json
npm run generate-ics # 生成 public/calendar*.ics
npm run build        # 完整校验 + 生成 .ics + TypeScript 检查 + 生产打包
```
