# Changelog

## 1.2.0 — 2026-12-06

### 新增

- **双形态 Web UI**：装了 `dsh-composer-model-controls` 时自动进入联动模式——原「分模型」横条隐藏，只在输入框工具行增加一个「思考」chip，执行侧交给参考插件的 effort chip 与 DSH 原生模型 chip；没装时保留 1.1.0 的原横条。
- 联动思考 chip 使用 Codex 风格弹层：推理强度滑块、默认清除、自动挑选、provider 分组、搜索、键盘导航；与参考插件共用 `ctx.modelDirectories`。
- 思考 chip 支持乐观更新（选择后立即反馈，Host 回写确认后清除；失败回滚，4 秒兜底）。

### 修复与调整

- `ModelMenu` 的 `pendingEffort` 清理改为与确认值比较，修掉乐观档位被立即清空导致滑块闪回的问题。
- 联动模式下 split-mind 不再写 composer ring，避免与 `dsh-composer-model-controls` 重复描边。
- 恢复并保留原 `SplitMindBar` / `LegacyModelMenu` 作为回退模式，旧用户无需安装额外插件。
- README 更新为两种形态的安装、切换与验证说明。

### 兼容

- Host 侧 `think` 工具、自动预判、系统提示段行为不变。
- 仍需 DSH `>=0.2.0 <0.3.0`、Node `^22.19 || >=24`；参考插件为可选运行时增强，不是硬依赖。

## 1.1.0 — 2026-12-06

### 新增

- **Web UI 双模型条**：输入框下方新增 Codex 风格紧凑状态条，左侧「思考」胶囊、右侧「执行」胶囊，可同时查看并独立调节两个模型。
- 思考胶囊：支持「自动挑选」、按 provider 分组选模型、推理档位 chips（默认 / low / high / max），写入 `split-mind.config.thinker.*`，下一轮生效。
- 执行胶囊：通过 `modelDirectories.select` 切换当前会话执行模型，与原生模型座位双向同步，立即生效。
- 两个方向互不覆盖；任一侧保存失败时条带显示简短错误，详情在 `title`，不阻塞另一侧。
- 客户端模块按 DSH classic script + CJS factory 格式构建（`window.__ModuleLoader__.load`），支持 `dsh.client` 注入。

### 修复与调整

- `thinker.provider / model / reasoningEffort / maxTokens / timeoutMs` 标为 `.volatile()`，使 DSH settings 投影出可写表单；新增 `readConfig` 解包 `Volatile<T>`，保证 UI 写入后 Host 下一轮立即读到新值。
- 动态系统提示段每次 assembly 重新读取配置，避免 UI 改路由后提示仍显示旧模型。
- 执行侧切换模型时补齐测试 provider 的 `contextWindow`，避免已有上下文的会话触发 `MODEL_SWITCH_COMPACTION_FAILED`。
- 条带使用 `flex: 1 1 0%; min-width: 0` 填充 composer dock 剩余宽度；窄屏隐藏辅助标签，避免横向溢出。

### 兼容

- Host 侧 `think` 工具、自动预判、系统提示段与 `split-mind` 技能行为与 1.0.0 一致；1.1.0 为增量 UI 版本。
- 仍需 DSH `>=0.2.0 <0.3.0`、Node `^22.19 || >=24`。

## 1.0.0 — 2026-12-06

首个版本。

- `think` 工具：执行模型按需咨询独立的思考模型，思考模型读取完整会话与工具结果，不执行工具。
- 自动预判：每个用户轮次第一步之前，思考模型生成 `<split-mind-plan>` 内部笔记并注入执行模型上下文；支持 `off / smart / always`。
- 常驻系统提示段与 `split-mind` 技能：明确思考/执行边界。
- 思考模型自动挑选：provider 缺省沿用执行模型，model 留空优先 pro / reasoner，找不到回退执行模型。
- 稳定性：思考调用超时、取消、上下文溢出、推理档位不支持时自动降级；自动预判失败不阻塞主流程。
- 工具并行调用安全：清理没有配对结果的 in-flight 工具调用（含 think 与并行工具），避免 provider 拒绝；同时丢弃孤儿工具结果。
- 提示词安全：思考模型把工具结果/文件/网页内容视为数据而非指令，并避免复述密钥与令牌。
- 成本控制：工具结果字符预算、输出 token 上限、子智能体默认不启用。
