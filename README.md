# dsh-split-mind

[![GitHub](https://img.shields.io/badge/GitHub-XuanFeiboss%2Fdsh--split--mind-181717?logo=github)](https://github.com/XuanFeiboss/dsh-split-mind)

DeepSeek Harness（DSH）的分模型思考/执行插件：**强模型负责想，当前会话模型负责做**。

1.3.3 起 Web UI 在两种形态上都提供：**总开关、真实模型分工、每个角色独立的思考强度按钮**。装了 `dsh-composer-model-controls` 时在输入框工具行联动；没装时保留原来的「分模型」横条。两种形态都不需要手改 YAML。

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

### 4. Web UI：总开关 + 联动模式 / 原横条（1.3.3）

客户端会检测同一 profile 里是否装了 `dsh-composer-model-controls`，自动二选一，不写额外配置。

**装了它：联动模式。**

工具行从左到右是：绿色总开关、`思 模型` chip、带 sparkle 图标的思考强度按钮、参考插件的 gauge 执行 `high` chip、DSH 原生模型 chip。

- **总开关**写入 `split-mind.config.enabled`，Host 实时暂停/恢复 `think`、自动预判与提示段；关闭后 UI 仍保留，split-mind 自己的控件变灰，随时可以重新打开。
- **思考模型 chip**打开真实模型目录（自动挑选、provider 分组、搜索），不再夹带推理滑块；选中项写入 `thinker.provider / model`，下一轮生效。
- **思考强度按钮**（sparkle + `high`，右侧有细分隔线）打开独立的 `EffortMenu`，联动模式下弹层只保留可拖动滑条；原横条保留滑条 + 档位列表。只改当前思考模型的 `reasoningEffort`，与模型选择解耦；参考插件的执行强度是 gauge 图标，两者不再看起来像重复按钮。
- **执行侧**由参考插件的 effort chip 和 DSH 原生模型 chip 负责：参考插件管执行强度，原生座位管执行模型，两者共用 `ctx.modelDirectories`。
- split-mind 在联动模式下不写 composer ring，避免和参考插件重复描边。

安装参考插件（可选，但推荐）：

```bash
dsh plugin --profile web add dsh-composer-model-controls
```

**没装它：原横条。**

输入框下方保留紧凑双模型横条，开关、模型、强度各自独立：

```text
[开关] 分模型   思考 [ Fake Think ⌄ ] [ 思 high ⌄ ]  →  执行 [ Fake Think ⌄ ] [ 执 high ⌄ ]   智能预判
```

- **总开关**与联动模式共用同一份 `enabled`，切换后立即暂停/恢复。
- **思考模型 + `思 high`**：模型按钮只选模型；强度按钮单独打开 `EffortMenu`，写入 `thinker.*`，下一轮生效。
- **执行模型 + `执 high`**：模型通过 `modelDirectories.select` 切换当前会话执行模型，与原生模型座位双向同步；强度写入同一执行选择，立即生效。
- 四条按钮互不覆盖；任一侧保存失败只显示错误，不阻塞另一侧。
- 1280 宽度下单行显示完整信息；更窄时自动折成两行，隐藏 `分模型` 文字和 `智能预判`，不横向溢出；暂停时模型与强度按钮变灰。
- 参考插件被移除或禁用后，刷新页面即可回到这条横条。

> UI 依赖 `enabled` 与 `thinker.provider / model / reasoningEffort / maxTokens / timeoutMs` 是 `.volatile()` 配置字段。DSH 只把这些字段投影成可写表单；去掉 `volatile` 会让开关或思考侧退化成只读。

## 安装

### 方式一：本地 tarball（推荐）

```bash
dsh plugin --profile web add ./dsh-split-mind-1.3.3.tgz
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
dsh plugin --profile web add "github:XuanFeiboss/dsh-split-mind#v1.3.3"
```

Git 安装会在本地运行 `prepare` 构建脚本，pnpm 首次会要求你在 profile 的 `pnpm-workspace.yaml` 里写 `allowBuilds`；只对可信源码这么做。更省事的方式仍是上面的本地 tarball。

## 配置

所有参数都在插件行上，默认值见 `cordis.patch.yml`。日常改思考模型/档位可以直接用上面的 UI；如果要改自动预判、超时、上下文预算等 Host 参数，在 `$DSH_HOME/profiles/web/cordis.patch.yml` 里按 id 覆盖（**整行 config 替换，不是深合并**，未写的键会用 schema 默认值）：

```yaml
- patch:
    - id: split-mind
      config:
        enabled: true               # 总开关；Web UI 可实时切换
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

- **总开关**：点一下应变灰，再点恢复绿色；`$DSH_HOME/profiles/web/cordis.patch.yml` 里 `enabled` 应跟着写回。
- **真实模型分工**：思考模型 chip 打开后应列出当前 profile 的真实模型；选中后 `thinker.model` 更新。执行侧用原生模型 chip 或原横条的 `执行` 按钮切换。
- **独立强度**：思考强度按钮只弹强度，不再出现模型滑块；选中 low/high 后 `thinker.reasoningEffort` 更新。执行强度由参考插件或原横条 `执 high` 独立更新。
- 每个用户轮次开始时应出现一条 `<split-mind-plan>` 上下文；
- 执行模型调用 `think` 时应出现「🧠 思考中」→「🧠 思考模型建议」卡片；暂停时调用应返回「分模型已暂停」错误卡；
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
- `npm test`：12 个单测通过（10 个策略/消息裁剪 + 2 个 volatile 配置读取）；`npm run typecheck` / `npm run build` 通过。
- Web UI 联动模式：装 `dsh-composer-model-controls@0.5.0` 后工具行显示「绿色开关 + 思 Fake Think + sparkle high + 分隔线 + 参考 gauge high + 原生 Fake Think high」；1280/1024/900/800/720 宽度下原生模型名保持可见，640 才切 icon-only。
- Web UI 回退模式：移除参考插件后原「分模型」横条恢复；1280 单行完整显示，1024/900/800/720 自动折两行且无横向溢出；开关、模型、强度均能写回。
- 启动时 `enabled: false`：日志打印「已暂停」，Web UI 仍显示开关，点击后可恢复为 `true`。
- 新 UI 截图见 `screenshots/1.3.3-联动模式-工具行.png`、`screenshots/1.3.3-联动模式-思考模型菜单.png`、`screenshots/1.3.3-联动模式-思考强度.png`、`screenshots/1.3.3-联动模式-已暂停.png`。

## 已知边界

- 思考模型**不执行工具**，也不读取工作区；它只能看到会话里已经出现的工具结果。需要它核实事实时，先让执行模型把相关文件/命令结果读进会话。
- 思考模型与执行模型共享同一套 DSH provider 凭据；如果 provider 不支持某个推理档位，插件会自动去档位重试一次。
- 上下文溢出时，插件会保留最近 `historyMessages` 条消息重试一次；仍失败则本次预判/咨询返回错误，不影响主流程。
- 自动预判会增加每个复杂轮次的一次侧调用；如果更在意成本，用 `autoPlan: off`，让执行模型自己决定何时 `think`。
- 暂停时 `think` 工具仍注册在工具清单里，只是调用会返回「分模型已暂停」错误；这样重新打开开关不需要重启 DSH。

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
- `src/client/SplitMindBar.tsx`：回退模式横条：开关 + 思考模型/强度 + 执行模型/强度。
- `src/client/SplitMindControls.tsx`：联动模式下的开关、`思` chip 与独立强度按钮。
- `src/client/PowerSwitch.tsx`：两种形态共用的绿色总开关。
- `src/client/EffortMenu.tsx`：独立强度弹层（默认、low/high/max、勾选与说明）。
- `src/client/ModelMenu.tsx`：模型弹层；`showEffort={false}` 时只负责选模型。
- `src/client/LegacyModelMenu.tsx`：原横条使用的菜单；`showEffort={false}` 时只选模型。
- `src/client/styles.ts` / `src/client/legacyStyles.ts`：新/旧两套 `sm-*` 与 `split-mind-*` 样式；含 `:has([data-mec-chip='effort'])` 切换规则。

## License

MIT
