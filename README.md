# hermes-plugins

[![Hermes](https://img.shields.io/badge/Hermes-%E2%89%A5%201.1.0%20%2F%200.21.6%20%2F%200.23.1-6e56cf?style=flat-square)](https://github.com/NousResearch/hermes-agent)
![plugins](https://img.shields.io/badge/plugins-7-2f81f7?style=flat-square)
![docs](https://img.shields.io/badge/%E6%AF%8F%E6%8F%92%E4%BB%B6-AGENT--INSTALL%20%2B%20CHANGELOG-3fb950?style=flat-square)

> 七个自建 [Hermes Agent](https://github.com/NousResearch/hermes-agent) 插件：一个模型对账台、一个套餐用量芯片、一个给**人**用的待办清单、Agnes AI 的文本 / 图像 / 视频，以及 OpenDesign Cloud 网关。
> 一个入口仓 + 7 个独立公开仓库；**每个插件都能单独装**，互不依赖。仓库根就是插件，推荐从独立仓库安装。

[插件一览](#插件一览) • [快速开始](#快速开始) • [配置](#配置) • [通过-agent-安装](#通过-agent-安装) • [更新与卸载](#更新与卸载) • [已知限制](#已知限制) • [安全边界](#安全边界) • [故障排查](#故障排查) • [项目结构](#项目结构)

## 插件一览

| 插件 | 类型 | 一句话 | 需要 key | 版本 |
|---|---|---|---|---|
| [`model-audit`](https://github.com/linkaixiang4883/model-audit) | 桌面 rail 页 + 设置页 | 逐次记录「请求 alias → 响应返回 model」，按响应模型判同族/异族（SDK 无上游响应头）；桌面 `/model-audit` 页（24 小时 / 7 天 / 30 天窗口，含 TTFT / 总耗时 p50/p95 竖向柱状图 + 平均 tok/s）；桌面 Settings ▸ Plugins → 模型对账 可设保留天数 + 立即清理；仪表盘页面自 0.8.0 下线 | 否 | `0.11.0` |
| [`opencode-go-usage`](https://github.com/linkaixiang4883/opencode-go-usage) | 桌面状态栏芯片 | OpenCode Go / Command Code GOAT / OpenDesign 的套餐用量（5h / 周 / 月或 5h / 7d）；只在使用这三家模型时出现，不占 rail 页面；OpenDesign 未登录时芯片显示「需登录」，面板点「登录 OpenDesign」走设备码登录 | 是 | `1.4.4` |
| [`agnes`](https://github.com/linkaixiang4883/agnes) | 模型 provider | 国际站 `agnes` + 国内站 `agnes-cn`；`agnes-3.1-flash`（1M，限量开放，以账户目录为准）/ `agnes-3.0-flash` / `agnes-2.5-flash`（512K，免费）与 `agnes-2.5-pro`（1M，reasoning） | 是 | `1.2.0` |
| [`agnes-image`](https://github.com/linkaixiang4883/agnes-image) | 生成后端 | 文生图 / 图生图 / 多图合成，国际站 `agnes-image` + 国内站 `agnes-cn-image` | 是 | `1.2.5` |
| [`agnes-video`](https://github.com/linkaixiang4883/agnes-video) | 生成后端 | 文生视频 / 图生视频 / 关键帧动画，异步任务 + 轮询；`agnes-video-2.5` / `2.5-flash` | 是 | `1.3.5` |
| [`opendesign`](https://github.com/linkaixiang4883/opendesign) | 模型 provider | OpenDesign Cloud 套餐网关（`amr-link.open-design.ai/v1`）；chat completions 主路径，上下文 / 输出 / 图片模态取自 `/v1/models`（eco 族视觉按实测校正为 True） | 是 | `0.3.7` |
| [`user-todo`](https://github.com/linkaixiang4883/user-todo) | 桌面侧栏页 + 停靠面板 + 仪表盘页 + 会话命令 `/user-todo` | **面向人**的待办清单：agent 把需要你拍板/动手的事项记进来（只记用户本人；其他 profile 看不到，相关事项直接完整说明），桌面侧栏「待办」（一键唤出右侧面板）、停靠面板与仪表盘页都能增删改，新建时可用下拉挑归属项目；每条带会话、项目；gateway / CLI / TUI 里可直接输入 `/user-todo` 纯文本查看（默认本项目 open，`all` 跨项目，`<编号>` 看全文）。REST 接口见 [`user-todo/API.md`](https://github.com/linkaixiang4883/user-todo/blob/main/API.md) | 否 | `0.6.2` |

`requires_hermes`：`model-audit` **≥ 1.1.0**（SDK）；3 个 **≥ 0.21.6**（`opencode-go-usage`、`agnes-image`、`agnes-video`）；`agnes`、`opendesign`、`user-todo` **≥ 0.23.1**。版本真源是各插件 `plugin.yaml` 的 `version`。

> 上表链接指向每个插件的独立公开仓库；安装说明、验收与变更分别在各自仓库的 `AGENT-INSTALL.md`、`CHANGELOG.md`。本仓的 `<插件>/` 目录是 Git 子模块，钉各独立仓库 `main` 的发布提交；日常开发在独立仓库的本地 clone。克隆本仓要带 `--recurse-submodules`（或 `git submodule update --init`）；安装请用独立仓库 URL，不要从本仓子目录安装。

> [!NOTE]
> 三个 agnes 插件各自注册**两个 provider**（国际站 + 国内站），所以在选择器里是**两个并列条目**。
> Hermes 没有「子选项」这种形式，这是设计如此，不是重复配置。

> [!IMPORTANT]
> 每个插件目录都带两份文档：**`AGENT-INSTALL.md`**（前置核对 → 安装 → 验收 → 故障对照表）和 **`CHANGELOG.md`**（逐版变更）。
> 想知道「装的是不是最新 / 这版改了什么」，看这两份，不要靠猜。

## 快速开始

前置：机器上有 `git`；Hermes 版本满足上表。七个插件走同一条命令形态：

```bash
# 两个工具
hermes plugins install linkaixiang4883/model-audit --enable
hermes plugins install linkaixiang4883/opencode-go-usage --enable

# Agnes 三件套（需要 key，见「配置」）
hermes plugins install linkaixiang4883/agnes --enable
hermes plugins install linkaixiang4883/agnes-image --enable
hermes plugins install linkaixiang4883/agnes-video --enable

# OpenDesign Cloud
hermes plugins install linkaixiang4883/opendesign --enable

# 用户待办（桌面面板 + 仪表盘页）
hermes plugins install linkaixiang4883/user-todo --enable
```

> [!WARNING]
> **agent 半 / provider 必须重启承载进程**：桌面端 App（整进程重开，`/restart` 不够）或 `hermes gateway run`。
> 不重启的话，选择器里看不到新注册的 provider，工具与系统提示小节也不会更新。
>
> **dashboard 不必为「新启用」重启**（0.23.x）：启动时挂载已启用的插件，之后才 enable 的在**首个请求**热挂载；
> 只有「改了已挂载插件的 `dashboard/plugin_api.py` / `manifest.api`」才需要重启一次。

> [!TIP]
> **验收三步**：`hermes plugins list` 看到 `enabled` 与正确版本 → `hermes plugins doctor <插件名>` 打出
> `OK: runtime discovery, manifest parsing, import, and registration passed` → 模型 provider 再发一次真请求
> （如 `hermes -z "只回复：连接成功" --provider opendesign -m deepseek-v4.1-flash`）。

> [!TIP]
> **从本地源码装**（仓库已 clone，在仓库根执行）：`hermes plugins install "file://$PWD" --enable`
> （Windows 用 `file://C:/path/to/<插件名>`，`file://` 必须两斜杠；根目录就是插件，不要再带子目录）。
> **完全离线**：把插件目录复制到 `<HERMES_HOME>/plugins/<插件名>/`，再 `hermes plugins enable <插件名>` ——
> 这样装的没有装源记录，之后 `update` 会拒绝它（想能更新就用 `install`）。

## 配置

运行时 key 一律写进 `<HERMES_HOME>/.env`（模型 provider 也可交给框架的凭据池）：

| 变量 | 用于 | 备注 |
|---|---|---|
| `AGNES_API_KEY` | `agnes` / `agnes-image` / `agnes-video` 国际站 | 也可 `hermes auth add agnes` |
| `AGNES_CN_API_KEY` | 国内站 `agnes-cn` / `agnes-cn-image` / `agnes-cn-video` | 也可 `hermes auth add agnes-cn` |
| `OPENDESIGN_API_KEY` | `opendesign` | `sk-amr-` 开头的**运行时** key，不是控制台 cookie |
| `OPENCODE_GO_API_KEY` | `opencode-go-usage` | 或 `hermes auth add opencode-go` |
| `COMMANDCODE_API_KEY` | 同上（GOAT） | 别名 `COMMAND_CODE_API_KEY` |
| `OPENDESIGN_CONTROL_KEY` | `opencode-go-usage`（OpenDesign） | 设备码登录后由插件后端写入 `.env` 的一行（账号级 controlKey，兼容 `VELA_CONTROL_KEY`）；模型 key `OPENDESIGN_API_KEY` 读不到额度 |

**图像 / 视频后端只认 `.env`**：它们的 provider id 不在凭据注册表里，`hermes auth add agnes-image` 会回 `Unknown provider`。

装好后把它选上（改的都是配置键，命令行 / Dashboard / 桌面端 / 直接改 config 四条路等价）：

| 要选的 | 命令 | 配置键 |
|---|---|---|
| 模型 | `hermes model`（交互式选择器） | `model.provider: agnes` / `agnes-cn` / `opendesign` |
| 图像 | `hermes tools` → Image Generation | `image_gen.provider: agnes-image`（国内站 `agnes-cn-image`） |
| 视频 | `hermes tools enable video_gen`，再 `hermes tools` → Video Generation | `video_gen.provider: agnes-video`（国内站 `agnes-cn-video`） |

> [!TIP]
> 脚本里可用 `hermes config set model.provider agnes`；`hermes model` 本身**没有位置参数**。
> 视频生成默认关闭，不先 `hermes tools enable video_gen` 就选不到任何视频后端。

## 通过 Agent 安装

不想自己敲命令？把下面这句**整句复制**给任意 Hermes Agent，它会照该插件的 `AGENT-INSTALL.md` 走完全流程：

```text
装 https://github.com/linkaixiang4883/<插件名>（独立仓库根就是插件）：按仓库里的 AGENT-INSTALL.md 做，
装完重启承载进程，并把 hermes plugins doctor <插件名> 的真实输出贴给我。
```

需要 key 的插件再加一句：`key 我自己填，你不要索取明文、不要代填`。

## 更新与卸载

```bash
hermes plugins update <插件名>     # 检查 + 更新一步到位（有新版答 Re-installed from …，没有答 already up to date）
hermes plugins disable <插件名>    # 停用，不删文件
hermes plugins remove <插件名>     # 连目录一起删
```

`<插件名>` 取 `model-audit` / `opencode-go-usage` / `user-todo` / `agnes` / `agnes-image` / `agnes-video` / `opendesign`。
**插件名 ≠ provider id**：`config.yaml` 与 `hermes model` 里写的是 provider id
（`agnes` / `agnes-cn` / `agnes-image` / `agnes-cn-image` / `agnes-video` / `agnes-cn-video` / `opendesign`）。

> [!NOTE]
> **独立仓库根安装会保留 `.git`，`check-updates` 可直接比较版本。** 旧的一仓多插件「子目录安装」目录里没有 `.git`，才会被列成 `drift` / `unknown`；那种安装 `update` 仍可用（按记录的源重新克隆），但建议改用独立仓库。

> [!WARNING]
> **`--ref` 装出来是 pinned 安装**：`hermes plugins update` 会拒绝它（提示改用 `install --force --ref <新 40 位 SHA>`）。
> 想跟分支更新就别用 `--ref`；pinned 还只接受完整 commit SHA，不接受 tag 名。

### 布局变更（2026-11）

插件目录已从分类形态（`model-providers/<名>`、`image_gen/<名>`、`video_gen/<名>`）迁到**顶层**（`<名>`），
让「仓库目录名 = `plugin.yaml` 的 `name` = 安装目录名」三者一致。

**在此之前装过的**：旧标识符已不存在，`update` 会失败。先删再按新标识符装（数据不受影响）：

```bash
hermes plugins remove <插件名>        # 必做：旧目录还在时 install 会回 already exists；
                                     # 分类目录下的旧装不删会被再装一份，同名 provider 重复注册
hermes plugins install linkaixiang4883/<插件名> --enable
```

## 已知限制

- **`model-audit` 的防掉包依赖响应头自证**：`opencode-go` 自 2026-10-19 起不再发自证头、`commandcode` 结构性无自证 →
  这两家只能记录调用 / 用量 / 耗时；带 `x-litellm-model-id` 一类头的 provider 仍可验。
- **`opendesign` 只接 chat**：`/responses` 的思考只是摘要、`/messages` 的 `reasoning_effort` 无效且上游有「200 + 空 content」缺陷。
- **`opendesign` 不发 `max_tokens`**：输出上限交给服务端；`/models` 的 `output_budget` 只观察、不进请求。
- **未登记模型不发 `reasoning_effort`**：网关上新增模型要等一次插件发布（写进静态表）才有档位，避免发错值 400。
- **`opendesign` 不覆盖错误分类**：429 / 额度 / 鉴权全部交回 Hermes 内置策略（`rate_limit` → 原地重试 → 轮换凭据 → fallback）。
- **`opencode-go-usage` 的 GOAT 月窗可能缺席**：`planId` 查不到套餐表或订阅接口失败时只显示 5h / 周；未开始的窗口没有重置倒计时。
- **`opencode-go-usage` 的 OpenDesign 用量要每个 profile 各自登录**：controlKey 写进各自 `$HERMES_HOME/.env`；设备码 10 分钟有效，浏览器批准后回面板会自动刷新（面板需保持打开，或重开走 hydrate）。
- **`user-todo` 的注入是快照**：系统提示里那份待办只在**新建会话 / 压缩边界**渲染；会话中途新增的条目不会自动出现，要 `user_todo list` 复核。

## 安全边界

- 七个插件都**不发遥测、不上传数据**。
- `model-audit` 的调用元数据（模型 / 端点 / 时间 / 耗时 / 会话 id）只写在本机 `<HERMES_HOME>/plugin-data/model-audit/`（SQLite），
  **不含消息正文**；会话标题不落库 —— 渲染时只读 Hermes 的 `state.db` 当场取，取不到就空着。它不碰任何 key。
- 凭据：模型 provider 由 Hermes 框架按 `env_vars` 解析；图像 / 视频后端走 `agent.secret_scope.get_secret()`
  （多 profile 下不会串）；`opencode-go-usage` 只把池里的 key 发给对应厂商的用量端点。key 不打印、不落盘、不进日志。
  唯一落盘例外：OpenDesign 设备码登录获批后，插件后端经公开 API 把 `OPENDESIGN_CONTROL_KEY` 写进 `<HERMES_HOME>/.env` 一行（不写插件目录、不回显）。
- 都不修改 Hermes 源码文件：`model-audit` 只在运行时内存里包一层 **fail-open** 的采集钩子（装不上就降级为「无信号」）。
- **已知债**：7 个插件 `validate` 不应再报 `⚠ private core imports`（`model-audit` 迁 SDK 后已清零；`agnes` 1.1.1 已迁公开面）。
  （结论仍是 `Validation passed`）—— 代价是核心一改就可能失效；`opendesign` / `agnes-image` / `agnes-video` 无此警告。

## 故障排查

| 症状 | 先看哪里 |
|---|---|
| 插件没加载 | `hermes plugins list`（`requires_hermes` 不满足会写原因）→ `hermes plugins doctor <插件名>` |
| 页面 / 接口 404 | `plugins.enabled` 里有它吗；0.23.x 起 enable 后首个请求会热挂载，日志看 `Mounted…` / `Hot-mounted…` |
| 桌面芯片不显示 | 是否正在用这两家的套餐模型（门控命中才注册芯片） |
| 模型 / 图像 / 视频选不到 | `hermes model` / `hermes tools` 里有没有；视频还要 `hermes tools enable video_gen` |
| 芯片显示 `Go —` / `GOAT —` | 凭证池与 `.env` 里都没有对应 key |
| `validate` 打 `⚠ private core imports` | 不应出现；`model-audit` 若报说明装的是 ≤0.10.0 旧版，`agnes` 若报说明是 ≤1.1.0 旧版 |
| 版本对不上 | `plugin.yaml`（真源）↔ `dashboard/manifest.json` ↔ `openapi.yaml` 的 `info.version`（有接口契约的）↔ 本表 ↔ `AGENT-INSTALL.md` 期望值 ↔ `CHANGELOG.md` |

## 项目结构

> 下面是初始化子模块后的结构；`<插件>/` 在主仓索引里是 gitlink，克隆主仓要带 `--recurse-submodules`。

```text
hermes-plugins/
├── model-audit/         # 仪表盘页 + 采集钩子 + SQLite 对账库
├── opencode-go-usage/   # 桌面芯片 + 只读用量后端（dashboard/ + desktop/）
├── user-todo/           # 面向人的待办：agent 工具 + 仪表盘页 + 桌面面板 + REST 契约（API.md / openapi.yaml）
├── agnes/               # 模型 provider：agnes + agnes-cn
├── agnes-image/         # 图像生成后端：agnes-image + agnes-cn-image
├── agnes-video/         # 视频生成后端：agnes-video + agnes-cn-video
└── opendesign/          # 模型 provider：opendesign（chat completions）
```

每个插件目录固定包含 `plugin.yaml`、`__init__.py`、`AGENT-INSTALL.md`、`CHANGELOG.md`、`LICENSE`；
有界面的另有 `dashboard/`（仪表盘页 + 后端）或 `desktop/`（桌面 UI：状态栏芯片或停靠面板）。本仓**没有构建步骤**，源码即产物。

---

仓库公开，采用 **MIT** 许可证；根目录的 `LICENSE` 与各插件仓库各自的 `LICENSE` 均适用。
