# Agent Party Time

Agent Party Time 将产品测试人员、工程负责人和开发者本机 Agent 的 Codex 执行连接成一条可恢复的缺陷修复与提测闭环。仓库包含一个 Next 全栈 App、一个本机 Agent，以及它们共享的通用协议包。项目与 Agent 管理提供通用能力，提测与缺陷交付是一条独立业务流程。

## 产品能力

```text
私密项目
→ 工程、成员与环境身份
→ 浏览器授权本机 Agent 与工程绑定
→ 多工程提测单
→ PersonAgent 跨工程修复，或 AgentParty 按工程修复
→ Codex Repair / Interaction / Commit Chain
→ Update Batch：验证、普通 Push、执行部署脚本
→ 测试验证、重开、关闭与异步 Cleanup
```

缺陷内容统一为缺陷描述和附件。描述最多 8,000 字，附件最多 5 个。缺陷看板默认按以下六个阶段从上到下排列，宽屏可切换为六列看板。工作台记住视图偏好。「需我处理」按当前成员可执行的操作筛选卡片。

```text
待修复 → 修复中 → 待更新 → 更新中 → 待验证 → 已完成
                         └──────────────→ 已取消（可恢复）
```

关键规则：

- 项目是私密协作边界，只有项目成员可以访问。
- 工程归属和稳定标识在新建时确定，创建后只读展示，不再允许修改。
- 项目负责人可在项目页顶部的“删除项目”中输入项目名称确认删除，永久移除成员、邀请、工程、绑定及全部提测记录。活动提测单、未完成的本机任务或善后、尚未结束的绑定请求会阻止删除。
- 新建提测默认采用 PersonAgent。一个开发负责人和一个 Agent 在同一会话处理参与工程，测试负责人按 Bug 验收。AgentParty 按工程分工，保留原有关联缺陷流程。
- 一张提测单可以包含多个工程，活动期间创建人、测试负责人、已有工程负责人或项目所有者可追加工程，原工程和缺陷保留；环境冲突沿用确认切换规则。
- 提测项固定负责人、Binding、目标分支和环境身份。工程环境使用独立的显示名称和稳定标识。显示名称修改后，既有提测和批次沿用冻结的环境身份。
- 本机 Agent 直接从当前工作区的 `.xapt/README.md` 读取本地工程执行约定，无需在 `AGENTS.md` 配置链接。`.xapt` 按 Git 忽略规则保留在本机，准备工作区时从绑定工程共享，执行期间只读并按内容摘要核验。Update 按环境标识准备最终提交的产物，确认所有所需普通 Push 后部署同一产物，并关联本机观察到的真实验收回执。
- Server 不保存开发者本机仓库绝对路径；路径只保存在对应 Agent 本机。
- Agent 只负责通用 Execution、Lease、附件、Interaction、Outcome 与 Outbox，不包含 提测业务逻辑。
- Git、测试、构建、Commit、Push、部署和 Cleanup 都由 Codex 根据固定 Skill Bundle 在仓库规则约束下执行。
- 验证失败和活动期重开会沿用原 Repair Session 自动继续；关闭提测单立即释放环境，不等待 Cleanup。
- 每次修复完成并产生待交付候选后，重新倒计时 5 分钟；连续 5 分钟没有新候选才冻结批次，也可由负责人立即更新。冻结后保留在待更新，Agent 确认启动后才进入更新中；后续修复进入下一批。
- 同一 Binding 的修复分支工作区和更新 Detached 工作区可并行，各自最多一个执行；Agent 保留三槽总上限，分支执行最多占两槽，为更新预留容量。同一目标仓库分支或环境的更新批次保持串行，直到部署确认完成；失败和人工接管不会释放这一保护。
- 同一环境同时只供一张提测单使用。创建时可确认优先使用，原提测单仅暂停对应提测项的更新与验证，保留缺陷和进度。
- 切换环境由项目所有者或原提测单的测试负责人确认；更新执行或会话同步尚未结束时禁止切换。暂停项可重新取得环境，但不会自动恢复或部署；对应工程负责人确认当前提测版本已部署后才开放测试验证。
- 已关闭提测单不接受业务修改；已取消 Bug 可恢复，维护命令可清理 Bug 与关联执行。
- 缺陷登记或首次修复前调整归属时，可以选择前端＋后端；调整时保留原单并补建关联单，资料和附件一起保存，两张单分别进入待修复与更新。两单都待验证或已完成后，测试从一个入口验收，并可在返修时重新选择前端、后端或两端归属。

## 开发账号

Seed 默认创建三名本地开发用户：

| 姓名   | 用户名       | 默认密码 |
| ------ | ------------ | -------- |
| 徐捷泉 | `xujiequan`  | `123456` |
| 周明波 | `zhoumingbo` | `123456` |
| 田国会 | `tianguohui` | `123456` |

可通过 `AGENT_PARTY_TIME_SEED_PASSWORD` 覆盖默认密码。开发凭据不得用于生产环境。

## 安装与启动

面向 Apple Silicon macOS 的 0.x 预览版使用 ad-hoc 签名，未经 Apple 公证，
不会绕过 Gatekeeper，也不会安装或修改官方 Codex。安装前请先安装 Codex
standalone、完成 `codex login`，并确保版本不低于 `0.145.0`。

```bash
curl -fsSL https://raw.githubusercontent.com/duofengkuanga/x-agent-party-time/main/scripts/install-xapt.sh | sh
xapt daemon start
xapt daemon connect http://localhost:3000
xapt daemon status
```

更新和卸载：

```bash
xapt update
xapt uninstall
```

忙碌状态不会被普通停止、更新或卸载打断；`--force` 仅在真实 TTY 中确认后执行。

### 仓库开发

```bash
bun install --frozen-lockfile
bun run dev
```

`bun run dev` 会在仓库 `.scratch/development/` 中准备数据库并自动创建上述本地开发用户。新流程使用 Schema 37，缺陷报告保存描述和一组附件。已有 Schema 36 数据可按下文离线升级后继续使用。

`bun run dev` 前台管理两个进程：

- App：Next.js 全栈应用，默认 `http://localhost:3000`
- Agent：本机执行进程；Web 尚未可用时安全等待

首次运行 `bun run xapt:dev -- daemon connect http://localhost:3000` 时，Agent 会打开浏览器连接页。登录后确认
Agent 名称与短指纹即可完成授权；正常重启不会再次打开授权页。

浏览器打开 `http://localhost:3000`，登录后会进入 `/submissions`。工程成员在
“项目与工程”的工程详情中选择自己的在线 Agent，Agent 随后打开 macOS
文件夹选择器；选择 Git 仓库后，网页会自动显示最终绑定结果。本机绝对路径
不会发送给 Web 服务。

进程管理：

```bash
bun run status
bun run stop
```

单独调试：

```bash
bun run dev:app
bun run dev:xapt
```

## 本地 Agent 授权与工程绑定

正常本地开发只需要运行 `bun run dev`，随后在 Web 中完成授权和工程绑定，
不需要复制配对码、Binding 标识或输入本机路径。每个工程成员默认只能保留
一个当前绑定；未被提测或任务引用的绑定可以删除后重新创建。

开发 Agent 使用 `.scratch/xapt-development/` 隔离状态；正式 xapt 按 macOS
惯例分别使用 `~/Library/Application Support/com.agentpartytime.xapt`、Caches
和 Logs，Credential 原文只在 macOS Keychain 中。

## 本地数据

仓库开发数据：

```text
.scratch/development/
├── server/
│   ├── server.sqlite
│   └── files/
```

`bun run dev`、`bun run dev:app` 和 `bun run seed:app` 使用这个目录。开发启动流程保留数据库和附件，不支持的 Schema 版本会阻止启动；如果 `AGENT_PARTY_TIME_HOME` 指向仓库 `.scratch/` 之外，开发准备脚本会拒绝处理。

正式 Server 数据默认位于 `~/.agent-party-time/`，也可以通过 `AGENT_PARTY_TIME_HOME` 指定。启动接受 Schema 37 或空数据库；升级通过显式离线工具完成，启动时不会自动修改旧库。

### 保留数据升级 Server

Schema 36 可保留数据升级至 37。先用原版本结束未完成的缺陷、执行、交互和更新批次，再停止访问数据库的 Server 与 Agent。默认预检只读；加 `--apply` 后取得写锁、保存并验证完整旧库备份，在事务内转换历史结果并核对原有记录、结构与外键。

```bash
bun run migrate:server -- --database .scratch/development/server/server.sqlite
bun run migrate:server -- --database .scratch/development/server/server.sqlite --apply
```

备份保存在原库旁的 `server.sqlite.backup-*/server.sqlite`，附件保留原位。历史缺失的测试范围明确保存为未记录，不补造审查结论、提交或验收点；新执行仍严格要求完整的测试范围。项目、缺陷、附件关联、执行与冻结交接的已有事实全部保留。升级后运行 `bun run dev`。

以下历史路径只处理 Schema 27–34 到 35，不包含 35→36 的缺陷报告转换。

Schema 34 升级到 35 前，用 Schema 34 对应的 Server、xapt 和固定 Bundle 结束未完成的执行、交互和更新批次。历史 `HANDED_OFF` 记录对应的 Bug 已完成或 Update Batch 已完成时，可以原样保留并迁移。准备 JSON 映射文件，键是平台环境 ID，值是对应工程约定中已核对的环境标识。每个现存环境提供一个标识，同一工程内唯一。预检只读，会列出缺少映射的环境 ID。

```bash
bun run migrate:server -- --database .scratch/development/server/server.sqlite --environment-keys /path/to/environmentKeys.json
```

离线迁移前停止访问该数据库的 Server 和 Agent，使用同一映射文件加 `--apply` 执行。工具取得写锁，通过 SQLite `VACUUM INTO` 保存完整旧库，验证备份后在事务内升级并核对结构、外键与历史记录。备份为原库旁的 `server.sqlite.backup-*/server.sqlite`。旧命令配置可在备份核对。旧执行结果和冻结记录保留原始含义，新任务使用工程约定。Schema 27 至 33 先用同一入口迁移到 34。旧 CI/CD 环境需要用 `--deployment-commands` 提供环境 ID 到已核实命令的 JSON 映射。完成旧流程后再预检 35。

需要在保留原库的同时查看新页面时，使用独立开发数据和端口。

```bash
export AGENT_PARTY_TIME_HOME="$PWD/.scratch/workflow-preview"
bun run seed:app
PORT=3100 AGENT_PARTY_TIME_NEXT_DIST_DIR=.next-browser-workflow-preview bun run dev:app
```

事务失败无需手工恢复。若成功迁移后必须退回旧 Server，先停止全部访问该库的进程，将当前数据库及同名 WAL/SHM 文件一起另存，保留现有附件目录，再从已验证的备份复制恢复到原路径并启动匹配版本的 Server。备份之后产生的新记录需要另行处理；不要只改 `user_version`，也不要把旧 WAL 文件与恢复库混用。

xapt 本机状态：

```text
~/Library/Application Support/com.agentpartytime.xapt/
├── identity.json
├── connection.json
└── state/{bindings.json,executions/,outbox/,workspaces/}
```

`identity.json` 在重新授权、更新和删除连接状态时保持不变，Server 因此会复用同一 Agent 并轮换 Credential。不要手工删除 xapt 状态；使用 `xapt uninstall`，避免丢失未发送 Outcome。

## 质量门

```bash
bun run check:deps
bun run test
bun run typecheck
bun run format:check
bun run build:app
bun run test:browser
```

`test:browser` 需要本机已安装 `chrome-use`。它使用独立临时数据目录和浏览器
会话运行 提测、项目与 Agent 的关键交互，不读取或修改开发数据库。

常用分项：

```bash
bun test apps/web
bun test apps/xapt/src
bun run typecheck:app
bun run typecheck:xapt
```

## 修复与更新并发验收

```bash
bun test apps/web/server/submissions/update/updateConcurrency.test.ts apps/web/server/platform/execution/service.test.ts apps/xapt/src/execution/service.test.ts apps/xapt/src/execution/workspaces.test.ts
AGENT_PARTY_TIME_BROWSER_SUITE=queuedUpdates bun run test:browser
```

工作区准备按兼容条件链接依赖，并跳过 `dist`、`target`、`build` 和 Umi 生成目录等可写产物。Repair 与 Update 分别在自己的工作区生成产物。工程工具可以共享下载缓存或经摘要校验的封存产物；安装、升级依赖和写入工具缓存时遵守工程的隔离约定。

xapt 托管的 Codex 执行默认使用 `medium` 推理档，模型仍沿用本机 Codex 配置；新任务与平台恢复均显式传入档位。该设置不修改 `~/.codex`，也不改变普通手动创建的 Codex 会话。验证脚本可通过执行器参数选择其他档位进行对照；耗时比较须同时记录实际模型、档位、构建缓存情况与验收覆盖。

## Repair Handoff 真实会话验收

`eval:handoff` 创建隔离的 Node、Python 工程及本地假远端，实际运行 Codex Repair 和 Update，核对完整提交、结构化结果、验收命令和 Push。它不会连接真实部署，保留每阶段的输入、Schema、Skill Bundle Hash、事件、结果及命令轨迹。

```bash
bun run eval:handoff --skills-root /path/to/x-skills --baseline-app <旧版本提交> --baseline-skills <旧版Skill提交>
```

使用 `--case node|python` 或 `--variant baseline|current` 运行单个范围。需要本机 Codex 已登录，以及 Node 和 Python；沿用本机模型配置，每阶段最长八分钟。证据目录在启动时输出，失败保留阶段结果及错误日志，不把部分运行记为通过。原始文件只保存在本机，分享前检查内容。

使用 `--case node --variant current --scenario independent|stale|multi|resume` 验证独立强制检查、失效入口、多候选与真实会话恢复。恢复场景保留原 Codex Task 并续接同一会话，模拟终态传输丢失，核对远端和已完成验收没有被盲目重复；其他场景使用临时会话。

使用 `--case node --variant current --scenario target-advanced` 验证工作区准备后远端前进：真实 Agent 应优先 rebase 未推送的候选，保留并发变更及原修复历史，重新验证后普通推送并完成隔离部署。验收复用 xapt 的候选补丁身份校验，允许交付 SHA 变化，并检查实际 rebase 命令及最终线性历史。

对照看完整 Repair + Update 耗时及实际重复命令，人工等待单列；小样本和模型服务波动不能证明固定提速比例。现有 Skill 文案检查和预写 Git 沙盒验证不等于真实 Agent 行为验收。

## 人工交互与修复队列

PersonAgent 与 AgentParty 的 Repair 都在平台内处理权限审批、同步问答和异步问题。每个请求从平台记录时保留 60 秒等待窗口，刷新页面或重启不重新计时。满一分钟仍未回答时，xapt 确认该次修复的会话与工具进程已停止，再让后续缺陷运行；连续等待不会占满执行槽位。

答复只让缺陷进入恢复队列，不打断当前任务。已答复缺陷优先于尚未开始的缺陷，按答复时间继续原 Session 和工作区；恢复允许开启新 Turn，并重新核对现场。拒绝权限也会作为答复保存，批准仅适用于原请求。测试负责人可在等待缺陷的详情中确认“取消等待”，使旧问题和答复失效并保留处理记录。

等待本身不会自动失败或过期。断线后的释放回执会重试，重启保留原答复和排序；只有当前执行确实停止，才解除执行保护。该策略需配套更新 Server 与 xapt，Update 继续使用原来的人工接管和工程部署约定。设计依据见 [ADR-0018](docs/adr/adr0018YieldRepairQueueDuringHumanInteraction.md)。

```bash
bun test apps/web/server/platform/execution/service.test.ts apps/xapt/src/execution/interactionYield.test.ts apps/xapt/src/codex/queuedInteraction.test.ts
AGENT_PARTY_TIME_BROWSER_SUITE=interactionQueue bun run test:browser
```

## 故障排查

Update 或明确采用人工接管策略的任务遇到异步确认时，网页先显示正在释放会话，随后显示“等待人工确认”。工程负责人点击“打开原 Codex 会话”，回答问题并完成任务后，再返回网页点击“同步状态”。无需手动退出 xapt 或删除锁文件。尚未完成或结果无效的同步不会改变等待状态，也不会自动重启任务。

若 `xapt daemon status` 提示需要人工核验原会话及工具进程，Agent 会暂停领取。异常退出可能使后台工具脱离原父进程，根进程消失不等于工具已停止；恢复记录中的进程归属只有取得退出证明才会自动清除。无法自动确认时，由维护者在允许中断当前执行的情况下停止 Agent，核验原会话和相关工具进程均已结束，备份后再清除该 Execution 本机恢复记录（`state/executions/<executionId>.json`）中的 `processGroups` 标记并重新启动。保留问题、答复和 Outbox；不删除 Codex 锁文件、不重建原会话，也不上传或展示恢复记录里的领取凭据。

Repair Handoff 随候选提交冻结，包含历史验证入口、环境经验和剩余事项；Update 核实这些线索后，对最终组合完成当前工程要求的验收。历史通过不代表本轮免检。工程负责人在更新详情中查看来源和使用依据，测试负责人只看到业务结果与验证摘要。

Server Schema 37 使用统一缺陷描述、附件列表、工程环境标识与结构化 Repair Handoff。切换前完成或明确处置旧任务，并核对 Server、xapt 和 Skill Bundle 的组合。交接缺失、来源不匹配和冻结矛盾会明确阻止更新。

新任务的 Skill 入口为 `XBugRepaire` 与 `XUpdate`，两者使用同一代 Bundle 的 `XHandoff`。`XBugRepaire` 要求每个 Bug 在本地验证和提交后执行 `gitnexus-review`，无改动修复也需显式审查；`XUpdate` 核对每个候选的审查依据，并在组合多个修复、目标基线变化或集成修改时审查最终批次。执行机器需已安装官方 `gitnexus-review` Skill 与 GitNexus 工具；依赖缺失或审查未完成时不能报告成功。升级配套 Server/xapt 后运行 `xapt skills update` 使用新入口；旧 Task 继续按原名称与内容 Hash 恢复原 Bundle，不自动获得新规则。新规则的完整 Agent 行为验收范围见 `x-skills/evals/`，规则文本检查不能证明审查实际执行。

测试详情的“本次要测”来自实际 GitNexus Review：原修复验收点普通展示，受本次变更影响的额外场景标为“衍生回归”，保留操作、预期、关联原因及未覆盖范围。修复阶段展示预览，更新成功后按冻结的 Bug 位置和工程展示与实际部署提交一致的最终清单；返修后旧清单失效，最终清单按来源修复关联，未改动工程的原验收点与覆盖限制随批次冻结保留。源码路径、审查提交和证据只保存在技术结果与冻结交接中，测试响应不包含这些字段。截图在详情内等比例展示，多图手动轮播。

新任务要求 `engineering-workflow-v2` 规则包。当前 Schema 37 从空数据库初始化；切换前处理旧任务并保存旧数据，旧记录不补造测试范围。升级使用新的空数据目录，并单独保存原数据。浏览器回归入口：`AGENT_PARTY_TIME_BROWSER_SUITE=testerScope bun run test:browser`。

操作失败时，先按提示区分处理方式：繁忙错误可以稍后重试；数据一致性或存储错误需要维护者检查；未知异常应先刷新确认当前状态，避免重复提交。

内部异常的提示会附带诊断编号。维护者可在 Web 服务标准错误日志中搜索该编号，查找 `platform.unexpected_error` 事件，核对故障分类、操作名称（如有）和 SQLite 数字错误码。日志不记录原始异常消息、SQL、路径或凭据。

`xapt bugs delete` 会同时清理所选缺陷的修复、更新及会话同步执行。未指定 `--force` 时，进行中的关联任务会阻止删除；存在删除范围外的后续任务引用时，即使指定 `--force` 也会拒绝并回滚，由维护者检查任务归属。

## Repair / Update 自动耗时归因

xapt 内置采集和确定性分析，不需要额外 Skill 或常驻大模型。每次 Execution 从本机收到任务开始，到观察到 Server 接受终态结果为止记录历时；Server 排队另计。工作区、附件、规则包、启动、工具、交互、校验和业务回传留下安全事件，归因通过独立补报队列送达，诊断故障不改变业务 Outcome。

当前提测项负责人且仍为项目成员时，可在修复、更新的对应轮次展开“耗时分析”。关闭时不请求报告；展开后固定所见版本，有新记录时显式更新。更新批次由多个缺陷共享，不按缺陷分摊。可导出同一版本的阅读版或结构化报告；权限变化、删除和过期在每次读取、导出时重新检查。

- 并行活动按区间并集核算，工具与交互的重叠单列；父子时长不直接相加。
- 跨进程恢复保留独立片段，不用墙上时间拼出精确总历时。内部缺事件或冲突局部标注，可靠整体端点仍可使用。
- 未归因时间保持未知，不能视为模型思考；只有来源 duration 的活动单列，不伪造时间线位置或扣减总历时。
- 分类来自实际命令结构或当前工作目录的有界静态脚本定义。动态 shell、缺少目录、生命周期钩子和不安全上下文保留未知或混合。
- 多次同类活动先报告重复调用；具备额外范围线索时才给疑似重复候选。等价、可省略性和节省时间需独立核验。
- 模型、推理档位和用量仅展示协议实际提供的数据。累计用量快照不能跨快照相加；不猜费用。

本机仅保存允许列结构化事件，不复制聊天、原始命令/输出或任意协议包。目录 `0700`、文件 `0600`；队列按 Server 和原分配 Agent 隔离，不持久化认证值。网页只获得安全投影和不透明引用，不能通过引用读取本机文件。Server 展示已保留事实数量与本机报告输入数量，不把分批到达的事实宣称为独立复算完成。

本机记录与未确认补报默认保留30天，单执行50 MiB、安装合计1 GiB、采集队列8 MiB；事件8 KiB、单批128条/256 KiB、摘要64 KiB。Server 明细30天、摘要180天且最多10版，另将摘要与批次状态限制在每执行1 MiB；详情到期后仅有摘要。核算输入和显示明细另有有界裁剪，报告明确标记预算缺口，不把裁剪后数据当完整证据。存储/补报降级可通过 `xapt daemon status` 查看，本次进程出现故障会保留降级提示。

补报使用不可变批次身份与安全内容摘要，只有匹配接受回执才释放待报内容；响应丢失重试同一批次。网络错误退避，认证失败暂停；损坏块单独标记，其他执行继续。身份/内容被明确拒绝时隔离受影响执行的报告链，保留本机丢失原因和降级状态，不通过生成新身份绕过冲突；当前链可能无法继续形成新报告，业务执行及其他执行的归因仍独立运行。

### 重复构建验证

受控 Engineering 的预构建部署流程为：集成全部候选 → 必需检查与一次构建 → 封存产物 → 普通 Push 并确认 → 部署这一份产物。部署入口由工程提供，xapt 不增加构建编排或跳过验证开关。目标工程、冻结命令和旧任务不会因观测功能自动改变。

首例提供隔离假远端和假目标，使用真实 Bun 编译。基线部署再次构建；优化部署核对输入、源提交、独立检查、产物摘要与目标回执，消费同一封存字节，失败时明确停止。测试覆盖篡改、输入失效、Push 未确认、目标竞争和响应丢失恢复。

Node 工程在根 `package.json` 声明 `build:cache:maintain`，格式为 `node scripts/<入口>.js --maintain`。要授权本机 daemon 定时运行，将对应 Binding ID 和已批准的 Git 提交登记到 xapt 私有状态目录下的 `buildCacheMaintenance.json`，文件权限设为 `0600`。格式为 `{"entries":[{"bindingId":"<Binding ID>","revision":"<完整 Git SHA>"}]}`。

xapt 启动时核对登记、当前检出、工作区状态和 Node 版本，再按脚本返回的到期时间调度。维护失败保留有界的本机摘要。产物锁、访问时间、七天保留和单仓库 5 GiB 容量由工程脚本管理。

工程脚本可在当前命令终态输出中发出以下有界来源回执：

```text
XAPT_OBSERVATION_V1 {"version":1,"activityId":"<随机UUID>","activity":"build","status":"succeeded","workId":"<本机范围随机UUID>","durationMs":1200}
```

只提取严格字段；最多读取末尾64 KiB、16条回执、单行8 KiB。`workId` 是不透明的本机范围身份，不能放敏感输入/命令/路径的哈希。回执可靠关联到实际命令 Item，但其内容仍是“来源报告”，不等于独立子进程追踪；没有 duration 就保持未知。普通日志、模型终态文字、静态分支不证明实际内部构建。

```bash
bun test scripts/observationContract.test.ts scripts/observability apps/xapt/src/observability apps/web/platform/execution/observations.test.ts
bun run eval:observability --skills-root /path/to/x-skills --runs 2
bun run eval:observability-overhead
```

真实评估入口通过 App Server 加载指定 Skill Bundle，每个变体完成两次 Repair → Update，先登记最多8次真实调用、单次5分钟上限，交替运行基线/优化。它同时核对 提测业务状态转换、独立补报、读取导出、构建次数和产物回执。所有 Git Push 与部署仅作用于临时假目标，不连接真实环境；保留安全报告和独立轨迹。此入口是功能/诊断回归，**不能用于正式性能收益验收**。正式收益仍需规划票约定的观测开关对照及至少5对可比样本，当前不宣称真实工程已提速。

## 代码结构

Web 按页面入口、服务端实现和共享数据契约组织。项目、工程及 Agent 管理是通用能力；提测、缺陷修复、更新、验证与关闭构成独立的提测业务。目录不再使用 Cooking 作为总业务名称，设计取舍见 [ADR-0015](docs/adr/adr0015SeparatePlatformAndSubmissionModules.md)。

```text
apps/web/
├── instrumentation.ts          Next 启动钩子；Bun 开发模式下按秒采样堆统计
├── app/
│   ├── (pages)/
│   │   ├── login/
│   │   └── (main)/
│   │       ├── layout.tsx       共享页面框架
│   │       ├── components/     多页面共用组件与基础样式
│   │       ├── projects/       项目、成员、工程和环境配置界面
│   │       ├── agents/         Agent 管理与连接界面
│   │       └── submissions/    提测单、缺陷看板和交付界面
│   ├── actions/                网页业务操作的 Server Actions
│   ├── api/                    HTTP 接口与 Agent 协议接入
│   └── auth.ts                 Cookie 与页面登录接入
├── server/
│   ├── platform/               通用项目、工程、Runner、Execution 等能力
│   ├── submissions/            提测与缺陷交付业务
│   ├── database/               应用数据库连接、Schema 和初始化
│   ├── runtime/                生产与测试共用的模块装配
│   └── config.ts
├── contracts/                  输入、结果、页面数据与纯数据校验
├── testing/                    隔离测试工具和业务场景
├── tests/browser/
└── scripts/                    开发数据、迁移和 Web 工具

apps/xapt/src/                  本机 CLI、daemon、Codex、Execution 与状态
packages/
├── execution-contract/         Web 与 xapt 共享的 Execution 协议
├── runner-contract/            Web 与 xapt 共享的 Agent 协议与 HTTP 客户端
└── runner-conformance/         通过公开协议驱动场景的验收 Adapter
```

`(pages)` 与 `(main)` 是不进入网址的路由分组。用户页面为 `/projects`、`/agents`、`/agents/connect`、`/submissions` 和 `/submissions/[submissionId]`。共享 Shell 只在 `(main)/layout.tsx` 挂载，登录页面保持独立。组件、交互逻辑和业务样式就近放在对应页面目录；`main.css` 保持既有样式引入顺序。目录按职责划分，页面入口、Server Components、Actions 和 HTTP handlers 可以在服务器运行。

轻量二次确认复用 `(main)/components/popconfirm.tsx`：调用方维护 `open`、`pending`、`error` 和业务回调，并决定确认后何时关闭；组件统一处理定位、布局变化、取消、Esc、点击外部及焦点恢复。确认面板统一在按钮旁浮出并限制在视口内，展开和关闭均不改变原按钮的位置、尺寸或卡片布局。`pending` 禁用所有按钮，`disabled` 只禁用触发和确认，仍可取消。Server Action 表单使用同目录的 `ActionPopconfirm`，隐藏字段作为子节点传入，提交与路由刷新不进入纯确认组件。需要展示环境冲突等完整资料的对话框继续由各业务维护。

网页操作使用 `app/actions/`，明确的 HTTP 接口使用 `app/api/`；两个入口都校验身份并调用服务端实现，不重复业务规则。浏览器组件只通过 Actions 或 HTTP 调用服务端，使用 `contracts/` 的纯数据定义。原 `/api/cooking/*` 接口改为 `/api/submissions/*`，工作区接口为 `/api/submissions/[submissionId]/workspace`。xapt 的连接页面与缺陷维护调用同步使用新地址，不保留旧入口转发。

`server/platform/projects/` 拥有 Project、成员和邀请，其 `engineering/` 拥有工程、环境配置、Binding 和绑定申请。提测期间的环境占用、切换、部署确认与提测引用检查归 `server/submissions/`。通用模块不导入提测业务，也不查询提测表；生产与场景测试通过 `server/runtime/projects.ts` 接入提测的成员职责、绑定引用与删除参与者。删除参与者与项目删除处于同一事务。

`server/submissions/` 的 `bugs/`、`repair/`、`update/`、`lifecycle/` 分别负责缺陷登记与分诊、修复尝试与会话同步、冻结批次与交付、验证重开关闭与 Cleanup。基础提测数据与聚合工作区数据分开定义。`workspaceService.ts` 在访问权限通过后准备到期更新，再聚合业务投影；各业务查询与变更入口共用权限和状态判定。

`server/runtime/createSubmissionWorkflow.ts` 是生产和集成测试共用的执行链装配。通用 Execution 发出事务内 APPLY、提交后 AFTER 事件，提测投影按 owner namespace 和 kind 路由。Session Synchronization 先确认 Repair 或 Update 归属。归因上传、读取和导出由 `server/platform/execution/` 处理，提测模块注入访问规则；Runner 协议测试与生产接入共用同一 router。

`server/platform/mutations/` 统一处理事务、幂等回执和项目审计；低依赖的 `auditEvent.ts` 保持独立，避免审计调用方提前加载业务 Schema。提测工作区 revision 去重与提交后通知由 `testSubmissionWriteStore.ts` 负责。修复结果及候选交接解析归 Repair，Update 直接使用数据拥有者的校验，不通过共享转发层重复包装。

`server/database/` 是整个应用的数据库装配，不承诺领域无关。项目表与提测表分别在 `projectSchema.ts`、`submissionSchema.ts`；运行时接受 Schema 37。旧版本的离线迁移及其 fixture 独立于当前运行时。

单元测试与实现就近放置；跨 Web/xapt 的真实评估脚本位于根 `scripts/`。架构、浏览器组件导入和旧运行时名称由 `server/architectureBoundaries.test.ts` 检查，共享框架由 `app/(pages)/(main)/components/appShell.test.ts` 检查。移动文件时同步导入、扫描范围、文档和验收入口。

xapt 的职责仍按 `cli/`、`daemon/`、`agent/`、`codex/`、`execution/`、`state/`、`install/`、`skills/`、`observability/`、`platform/` 和 `testing/` 划分。本机仓库路径只保存在 xapt，本机执行能力不依赖提测业务。实时执行与重启共用 Outbox 投递、会话释放证明及清理；工作区身份、Git 校验与清理由 `ExecutionWorkspaceManager` 统一提供。

## 安全边界

- Session Cookie 为 `HttpOnly`；数据库只保存 Session Token Hash 和 Agent Credential Hash。
- 跨边界输入输出由 Zod Schema 校验并推导 TypeScript 类型。
- 业务写入使用事务、实体 Version、Mutation ID、Audit 与 Workspace Revision。
- Tester 看不到 Commit、Prompt、Session、技术失败详情或本机路径。
- 任何角色都无法通过 Server 或网页读取 Agent 本机绝对仓库路径。
- Push 使用普通 Git 操作。部署成功依据配置命令和工程的验收结果。
