# Changelog

## 1.3.3 — 2026-12-06

### 修复与调整

- **联动模式只保留拖动条**：`EffortMenu` 新增 `sliderOnly`，联动行打开强度弹层时不再显示「默认 / low / high」档位列表，只保留推理强度滑条和当前档位名；原横条仍保留滑条 + 列表。
- 联动滑条继续支持拖动、方向键 / Home / End，松手提交；`thinker.reasoningEffort` 写回路径不变。

## 1.3.2 — 2026-12-06

### 修复与调整

- **恢复联动模式的可拖动强度条**：`EffortMenu` 顶部重新加入推理强度滑条，可按住拖动、方向键 / Home / End 调整，松手提交；下方档位列表仍保留，点选也能直接应用。
- 滑条与档位列表共用 `current / defaultEffort`，默认档、无档位模型和 busy 状态都有对应展示。
- 思考强度按钮仍是 sparkle + 右侧分隔线，执行强度仍是参考插件的 gauge，不重新合并回模型菜单。

## 1.3.1 — 2026-12-06

### 修复与调整

- **联动接管更容易辨认**：思考强度按钮改为 sparkle 图标 + `high`，并在右侧加细分隔线；参考插件负责的执行强度仍是 gauge 图标，两个 `high` 不再看起来像重复按钮。
- **暂停态有反馈**：总开关关闭时，split-mind 自己的模型 chip、强度按钮和原横条控件变灰；开关本身仍可点击恢复。
- 720px 及以下隐藏思考强度按钮的 sparkle 图标，保留分隔线，确保 DSH 原生模型名仍显示。
- README 补充联动模式与回退模式的开关、真实模型分工、独立强度说明。

## 1.3.0 — 2026-12-06

### 新增

- **Web UI 总开关**：联动工具行和原横条都加入绿色 `分模型` 开关，写入 `split-mind.config.enabled`。关闭后 Host 实时暂停 `think`、自动预判与提示段，UI 仍保留，可随时重新打开；启动时 `enabled: false` 也会显示开关。
- **真实模型分工**：思考模型按钮改为打开真实模型目录，只负责选 `thinker.provider / model`；执行模型在联动模式用 DSH 原生模型 chip，在原横条用 `modelDirectories.select`。
- **思考/执行独立强度按钮**：联动行显示 `思 high`，原横条显示 `思 high` / `执 high`；强度按钮打开独立的 `EffortMenu`，模型菜单不再夹带推理滑块。
- 新增 `PowerSwitch` 与 `EffortMenu` 两个客户端组件；`ModelMenu` / `LegacyModelMenu` 支持 `showEffort={false}`。
- 开关与选择都带乐观更新：点击立即反馈，保存失败回滚并显示错误。

### 修复与调整

- `enabled` 改为 `.volatile()`，`readConfig` 解包后 Host 每轮读取 live 值；启动时不再因为 `enabled: false` 跳过 UI 注册。
- 联动行去掉 `思考` 长角色名，改用 `思`，并用 scoped 紧凑 padding 抵消宽度，保证原生模型名在 720px 以上仍可见。
- 原横条支持窄屏折行：1280px 单行，1024/900/800/720px 自动两行，隐藏 `分模型` 文字与 `智能预判`，不再把模型按钮压成 16px。
- 暂停时 `think` 工具仍注册，但调用直接返回「分模型已暂停」，避免重开开关需要重启 DSH。
- 原横条的思考/执行强度按钮从 `强度 high` 改为 `思 high` / `执 high`，在窄屏更省宽度，也和联动行一致。

### 兼容

- Host 侧 `think` 工具、自动预判、系统提示段在 `enabled: true` 时行为与 1.2.0 一致。
- 仍需 DSH `>=0.2.0 <0.3.0`、Node `^22.19 || >=24`；`dsh-composer-model-controls@0.5.0` 仍为可选联动增强。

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
