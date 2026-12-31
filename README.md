# PlanCraft 1.20.1 · 建筑图片转 Minecraft 数据包

把照片、建筑草图、概念图或游戏截图交给支持看图的 AI Agent，让它按图搭出可编辑的 Minecraft 建筑。已有 [PlanCraft](https://github.com/GaborWnuk/PlanCraft) 的 `build.json` 也可以直接转换。

**Minecraft Java 1.20.1 · Forge 47.3.0 测试通过 · Node.js 24 · MIT**

![原创双塔门楼的等轴测、正面和顶视预览](gatehouse.png)

*预览来自仓库内的[门楼模型](skills/plancraft-1201/assets/gatehouse.scene.json)。方块颜色与形状是近似值，实际游戏会应用材质和连接规则。*

## 让 Agent 安装

复制下面这句话给支持 Agent Skills 的助手。

> 请从 https://github.com/RococoShinNaitosheido/plancraft-1201-skill/tree/main/skills/plancraft-1201 安装 plancraft-1201 技能，检查 Node.js 24，并用自带的 gatehouse.scene.json 验证一次。只生成文件，不改我的世界。

也可以使用 [Skills CLI](https://github.com/vercel-labs/skills)。

```sh
npx skills add RococoShinNaitosheido/plancraft-1201-skill --skill plancraft-1201
```

手动安装时，复制整个 [skills/plancraft-1201](skills/plancraft-1201) 文件夹到助手支持的 skills 目录。转换器只使用 Node.js 标准库。图片模式需要宿主 Agent 支持看图、运行命令和写文件。

## 上传图片后怎么说

> $plancraft-1201 参照这张建筑图搭一座能走进去的神殿。正门宽 9 格，保留图中的双塔和屋顶轮廓，主厅留出 31 × 31 格净空。请检查预览后给我可编辑模型和 Java 1.20.1 数据包。看不到的部分请说明设计依据。

Agent 观察图片、确定比例并编写 [scene.json](skills/plancraft-1201/references/scene.md)。本地脚本将模型编译为方块、PNG 预览、PlanCraft 格式 JSON 和数据包 ZIP。可让 Agent 继续修改同一份场景。单张图无法唯一确定进深、背面、室内或真实尺寸。侧视图、平面图和一个已知尺寸能减少猜测。

## 本地运行

在仓库根目录运行。脚本直接接收场景 JSON 或北向的 PlanCraft 编译结果。照片由看图 Agent 解读，脚本不会上传图片，也不调用外部模型。

```sh
node skills/plancraft-1201/scripts/convert.cjs skills/plancraft-1201/assets/gatehouse.scene.json gatehouse --out out
node skills/plancraft-1201/scripts/convert.cjs path/to/build.json temple --check
node skills/plancraft-1201/scripts/convert.cjs path/to/build.json temple --out out
```

`--check` 只检查。转换默认拒绝覆盖同名文件。新版本可换输出目录或 ID。ID 以小写英文字母开头，最多 33 位，可含数字和下划线。编译场景还会生成 `pc_<id>.build.json`，可以独立再转换。

### 在游戏里查看

先在空旷的测试世界验证。只把生成的 `pc_<id>-1.20.1.zip` 放进存档的 `datapacks`，开启命令，执行 `/reload`。检查终端报告或包内 `PLACEMENT.txt` 的 X、Z 相对范围及允许的脚下 Y 高度。示例门楼使用 `/function pc_gatehouse:place`，建筑位于玩家北侧。

**放置会替换目标方块，跳过空气，没有撤销。** 技能不会自动放置或写入存档。请使用公开的 `:place` 入口，它会检查主世界、高度和运行中的区块。若无完成提示，请检查模拟距离和区块是否加载。超大建筑会增加内存和单次放置耗时。

### 兼容性

- 仅支持 Minecraft Java 1.20.1 原版方块及属性。未知材料、数字方块编号、非空方块实体 NBT 或特殊控制方块会被拒绝。新版材料请先在源模型中替换。
- 自动切分为每边最多 32 格的模板，避开门的上下半截。脚本不处理实体、自动生成、存档编辑或复杂红石行为。原版重算玻璃板和铁栏杆连接时可能调整外观。
- 输入 X 和 Z 各最多 256 格，总计最多 1,200 万个单元。场景上限为 384 层。编译输入可带空白顶层，存储高度最多 512，实际占用须适合主世界。
- 在独立 Forge 47.3.0 测试世界回读了 [Varso Tower 官方样例](https://github.com/GaborWnuk/PlanCraft/tree/b0746140cf378d7e03b16887ef64ff9d99991f86/buildings/varso-tower)。52 个模板、190,392 个非空气方块的种类和位置一致。游戏重算了 105 处连接属性。该测试验证 JSON 转换，不能衡量单图还原精度。

## English quick start

Install the skill with the command above. Attach an architectural photo, drawing, concept or game screenshot to a vision-capable agent and try this prompt.

> Use $plancraft-1201 to model this building with a walkable entrance. Preserve its silhouette, explain inferred geometry, inspect the preview and deliver the editable scene and Java 1.20.1 data pack. Leave my saves alone.

The agent authors the geometry. The offline Node.js 24 scripts compile a [scene](skills/plancraft-1201/references/scene.md) or an existing north-facing PlanCraft export. A single view cannot recover hidden geometry reliably. Use the placement command and bounds from the output report on a clear test site. Placement replaces blocks, skips air and has no undo. No automatic world edits or runtime loader dependency.

## Development and attribution

Run `node --test test/convert.test.cjs` with Node.js 24. Rebuild the block-name and property table from a local vanilla Java 1.20.1 data report with `node tools/extract-states.cjs path/to/reports/blocks.json`. The repository includes no Minecraft code, game textures or world saves.

An independent community tool by **RococoShinNaitosheido**, distributed under [MIT](LICENSE). [PlanCraft](https://github.com/GaborWnuk/PlanCraft) is by Gabor Wnuk. Its [notice](skills/plancraft-1201/assets/PlanCraft-LICENSE.txt) is included for attribution. Users retain responsibility for permissions on their reference images and models. No affiliation with Mojang, Microsoft or the PlanCraft project.
