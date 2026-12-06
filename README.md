# dsh-split-mind

[![GitHub](https://img.shields.io/badge/GitHub-XuanFeiboss%2Fdsh--split--mind-181717?logo=github)](https://github.com/XuanFeiboss/dsh-split-mind)

DeepSeek Harness（DSH）的分模型思考/执行插件：**强模型负责想，当前会话模型负责做**。

1.2.0 起 Web UI 提供两种形态：装了 `dsh-composer-model-controls` 时，在输入框工具行加一个「思考」chip 与它的推理强度 chip 联动；没装时保留原来的「分模型」双模型横条。两种形态都不需要手改 YAML。

它把一次会话拆成两个角色：

- **思考模型（Thinker）**：独立的一次侧调用，读取完整会话、工具结果与当前工具清单，负责规划、诊断、方案权衡和完成前复核；不接触工具，不改文件。
- **执行模型（Executor）**：你当前在 DSH 里选择的模型，继续负责调用工具、改代码、跑命令、验证与最终答复。

这样可以用 `deepseek-v4-pro` 这类更强（或更贵）的模型承担推理，把多步工具执行留给 `deepseek-flash` 这类更快/更便宜的模型。

## 四个能力

### 1. `think` 工具（按需咨询）

执行模型遇到复杂规划、卡点、方案取舍、长链路执行前预判，或完成前需要第二意见时，调用：

```json
{ "question": "现在有两个方案：A ... B ...，我该选哪个？判断依据是什么？" }
```

思考模型会读取当前完整会话（含工具结果，自动做上下文裁剪）后返回判断、理由与下一步建议。工具结果会以「🧠 思考模型建议」卡片呈现。

### 2. 自动预判（每个用户轮次一次）

`autoPlan: smart`（默认）时，每个用户轮次的第一步之前，思考模型先读一遍会话，输出一份结构化预判：

1. 任务理解与成功标准
2. 关键事实、约束与风险
3. 执行步骤（标注工具/文件/验证点）
4. 卡点预判与备选方案
5. 给执行模型的一句起手指令

预判以 `<split-mind-plan>` 内部上下文注入同一批消息，不是新的用户指令；失败、超时、取消都会静默放行，不会阻塞执行。

`smart` 只对复杂请求触发（长度 ≥ `autoPlanMinChars` 或命中复杂关键词）；`always` 每轮都预判；`off` 关闭。

### 3. 常驻提示段 + `split-mind` 技能

提示段把边界讲清楚：思考模型不接触工具，任何文件改动/命令/验证都必须由执行模型完成；`think` 的建议是参考，不是命令。技能里是更详细的使用时机与边界说明。

### 4. Web UI：联动模式 + 原横条（1.2.0）

客户端会检测同一 profile 里是否装了 `dsh-composer-model-controls`，自动二选一，不写额外配置。

**装了它：联动模式。**

- 原来的「分模型」横条自动隐藏，输入框工具行只增加一个 `思考` chip：sparkle 图标 + 角色 + 模型名 + 推理档位 + chevron。
- 执行侧完全交给参考插件的 effort chip（如 `high`）和 DSH 原生模型 chip，不再重复一个执行入口；两者共用 `ctx.modelDirectories`，模型目录变化会同步。
- 点开思考 chip 是 Codex 风格弹层：推理强度滑块（off / low / high / max 按模型能力生成，支持拖动、方向键、Home/End）、「默认」清除、顶部「自动挑选」、按 provider 分组的模型列表、搜索、上下键与 Escape。
- 思考 chip 的选择写入 `split-mind.config.thinker.*`，下一轮生效；执行模型和 effort 由参考插件/原生座位负责。
- split-mind 在联动模式下不写 composer ring，避免和参考插件重复描边。

安装参考插件（可选，但推荐）：

```bash
dsh plugin --profile web add dsh-composer-model-controls
```

**没装它：原横条。**

输入框下方保留 1.1.0 的紧凑双模型横条，两个胶囊各自独立：

```text
● 分模型   思考 [ 自动挑选 ⌄ ]  →  执行 [ deepseek-flash · low ⌄ ]        智能预判
```

- **思考胶囊**：选择思考模型，支持「自动挑选」、按 provider 分组、推理档位 chips，写入 `thinker.*`，下一轮生效。
- **执行胶囊**：通过 `modelDirectories.select` 切换当前会话执行模型，与原生模型座位双向同步，立即生效。
- 两条胶囊互不覆盖；任一侧保存失败只显示错误，不阻塞另一侧。
- 参考插件被移除或禁用后，刷新页面即可回到这条横条。

> UI 依赖 `thinker.provider / model / reasoningEffort / maxTokens / timeoutMs` 是 `.volatile()` 配置字段。DSH 只把这些字段投影成可写表单；去掉 `volatile` 会让思考侧退化成只读。

## 安装

### 方式一：本地 tarball（推荐）

```bash
dsh plugin --profile web add ./dsh-split-mind-1.2.0.tgz
```

安装后**完全退出并重启** `dsh web`。首次安装可以在不启动的情况下验证组合：

```bash
dsh --profile web --dump-config
```

输出中应出现 `split-mind` 行。

### 方式二：npm

```bash
dsh plugin --profile web add dsh-split-mind
```

### 方式三：Git 源码（公开仓库）

```bash
dsh plugin --profile web add "github:XuanFeiboss/dsh-split-mind#v1.2.0"
```

Git 安装会在本地运行 `prepare` 构建脚本，pnpm 首次会要求你在 profile 的 `pnpm-workspace.yaml` 里写 `allowBuilds`；只对可信源码这么做。更省事的方式仍是上面的本地 tarball。

## 配置

所有参数都在插件行上，默认值见 `cordis.patch.yml`。日常改思考模型/档位可以直接用上面的 UI；如果要改自动预判、超时、上下文预算等 Host 参数，在 `$DSH_HOME/profiles/web/cordis.patch.yml` 里按 id 覆盖（**整行 config 替换，不是深合并**，未写的键会用 schema 默认值）：

```yaml
- patch:
    - id: split-mind
      config:
        enabled: true
        thinker:
          provider: deepseek-official
          model: deepseek-v4-pro   # 留空则自动挑 pro / reasoner，找不到回退执行模型
          reasoningEffort: high     # off | low | high | max；留空走模型默认
          maxTokens: 2048
          timeoutMs: 120000
        autoPlan: smart             # off | smart | always
        autoPlanMinChars: 16
        applyToSubagents: false
        thinkTool: true
        promptSection: true
        skill: true
        historyMessages: 60
        maxToolResultChars: 6000
        language: auto              # auto | zh | en
        debug: false
```

### 推荐组合

| 角色 | provider / model | 说明 |
|---|---|---|
| 思考 | `deepseek-official` / `deepseek-v4-pro` | 更强推理；不支持图片，插件会自动把图片换成文字占位 |
| 执行 | 会话里选 `deepseek-flash` | V4.1 Flash，工具调用快、成本低、原生多模态 |

如果账号里没有 `deepseek-v4-pro`，把 `thinker.model` 留空，插件会自动挑选；如果整个路由只有一个模型，思考模型会回退到执行模型（仍可用，但分模型收益变小）。

### 成本控制

- `autoPlan: smart` + 调大 `autoPlanMinChars`：只让复杂请求触发预判。
- `autoPlan: off`：完全按需，只保留 `think` 工具。
- `thinker.maxTokens`：预判/咨询的输出上限，默认 2048。
- `maxToolResultChars`：思考模型看到的单条工具结果上限，默认 6000 字符，避免把整段构建日志转发过去。
- `applyToSubagents: false`：子智能体不注册 `think`，也不自动预判，省掉重复思考。

## 验证

跑一个需要多步工具的任务，然后在 Web UI 里：

- 输入框下方应出现「分模型 / 思考 / 执行」状态条；点开两个胶囊应能分别切换模型，条带立即更新；
- 每个用户轮次开始时应出现一条 `<split-mind-plan>` 上下文；
- 执行模型调用 `think` 时应出现「🧠 思考中」→「🧠 思考模型建议」卡片；
- 设置 `debug: true` 后，终端会打印思考调用耗时与字数（不打印正文）。

也可以直接看会话日志里的模型元数据：

```bash
zstd -d -c "$DSH_HOME"/sessions/<workspace>/<session>/session.jsonl.zstd \
  | grep '"type":"assistant/message"' \
  | grep -o '"model":"[^"]*"' | sort | uniq -c
```

主会话应只有执行模型；思考调用是侧调用，不会写入会话 assistant 消息。

## 已验证

- DSH `0.2.2-rc.5` + Node `22.23`：`web` profile 正常激活，无 peer/DSL 报错。
- `headless` + 假 provider 端到端：自动预判 → 执行模型调用 `think` → 思考模型返回建议 → 执行模型完成最终答复；会话日志中预判笔记的 source 为 `split-mind`，assistant 消息仍只有执行模型。
- `npm test`：12 个单测通过（10 个策略/消息裁剪 + 2 个 volatile 配置读取）；`npm run typecheck` 通过。
- Web UI 联动模式：装 `dsh-composer-model-controls@0.5.0` 后原横条隐藏，工具行显示「思考 Fake Think high」+ 参考 `high` chip + 原生模型 chip；思考弹层的模型/档位切换正常。
- Web UI 回退模式：移除参考插件后原「分模型」横条恢复，思考/执行两个胶囊与菜单正常；1280 宽度下无横向溢出、无 pageerror。
- 新 UI 截图见 `screenshots/新UI-联动模式-工具行.png`、`screenshots/新UI-联动模式-思考菜单.png`、`screenshots/新UI-未装联动插件-原横条.png`。

## 已知边界

- 思考模型**不执行工具**，也不读取工作区；它只能看到会话里已经出现的工具结果。需要它核实事实时，先让执行模型把相关文件/命令结果读进会话。
- 思考模型与执行模型共享同一套 DSH provider 凭据；如果 provider 不支持某个推理档位，插件会自动去档位重试一次。
- 上下文溢出时，插件会保留最近 `historyMessages` 条消息重试一次；仍失败则本次预判/咨询返回错误，不影响主流程。
- 自动预判会增加每个复杂轮次的一次侧调用；如果更在意成本，用 `autoPlan: off`，让执行模型自己决定何时 `think`。

## 开发

```bash
npm install
npm run typecheck
npm test
npm run build
```

- `src/policy.ts`：纯策略（是否预判、复杂度、角色判断），有单测。
- `src/thinker.ts`：侧调用、模型自动挑选、消息裁剪、超时与降级。
- `src/tool.ts`：`think` 工具。
- `src/auto-plan.ts`：`agent/pre-step` 注入。
- `src/prompts.ts`：所有模型/用户文案。
- `src/client/index.tsx`：Web 客户端入口；同时注册 `conversation.composer.dock`（原横条）与 `conversation.input.right`（联动思考 chip），按参考插件是否存在自动切换。
- `src/client/SplitMindBar.tsx`：回退模式的原双模型横条（1.1.0 行为）。
- `src/client/SplitMindControls.tsx`：联动模式下的思考 chip 与选项状态。
- `src/client/ModelMenu.tsx`：联动模式的 Codex 风格弹层（推理滑块、分组、搜索、键盘导航）。
- `src/client/LegacyModelMenu.tsx`：原横条使用的菜单，保持 1.1.0 行为。
- `src/client/styles.ts` / `src/client/legacyStyles.ts`：新/旧两套 `sm-*` 与 `split-mind-*` 样式；含 `:has([data-mec-chip='effort'])` 切换规则。

## License

MIT
