# PlanCraft 1.20.1 照着图片搭建筑

简体中文 · [English](#english)

把建筑照片、草图或游戏截图发给能看图的助手，告诉它你想在 Minecraft 里怎么搭。它会先做一份能改的模型，给你看预览，再打包成 Java 版 1.20.1 能用的数据包。

比如下面这座门楼。想把正门再开宽两格，或者把屋顶换成深板岩，直接跟助手说就行。

![双塔门楼的斜视图、正视图和俯视图](gatehouse.png)

[门楼模型](skills/plancraft-1201/assets/gatehouse.scene.json)随技能一起安装。预览图方便看轮廓和比例，玻璃、楼梯和台阶都按整格显示，进游戏才能看到实际形状和材质。

## 安装

把这段话发给支持 Agent Skills 的助手。

> 请从 https://github.com/RococoShinNaitosheido/plancraft-1201-skill/tree/main/skills/plancraft-1201 安装 plancraft-1201。检查一下 Node.js 版本，再用自带的门楼跑一遍，给我看看预览图。先别动我的存档。

也可以用 [Skills CLI](https://github.com/vercel-labs/skills) 安装，或把整个 [plancraft-1201 文件夹](skills/plancraft-1201) 复制到助手的技能目录。

```sh
npx skills add RococoShinNaitosheido/plancraft-1201-skill --skill plancraft-1201
```

建议用 Node.js 24 LTS，无需额外安装依赖。图片由助手解读，转换脚本只在本地处理模型。选助手时，记得确认它能看图、写文件和运行命令。

## 发张图试试

> $plancraft-1201 照着这张图搭座神殿。保留两边的塔和屋顶的轮廓，正门开 9 格宽。主厅中间留出 31 × 31 格，别放柱子。背面你来设计。搭好后给我预览图、模型和数据包。

只有一张正面照也能开始。房子有多深、背面长什么样、屋里怎么布置，都得靠助手推测。要是你在意比例，补一张侧面照，或者告诉它大门有多宽、楼有多高。

## 在游戏里怎么看

1. 新建一个允许使用命令的超平坦测试世界。把生成的 `pc_<id>-1.20.1.zip` 原样放进存档的 `datapacks` 目录，进游戏执行 `/reload`。
2. 打开 ZIP 里的 `PLACEMENT.txt`，确认建筑占多大地方、你能站在哪些高度。建筑会出现在你北边。
3. 找好位置，执行文件里的放置命令。自带门楼用 `/function pc_gatehouse:place`。

**放置会覆盖原有方块，无法一键撤销。** 模型里空着的地方会保留原地形。数据包不会自动放置建筑。如果只看到检查区块的提示，等附近区块加载好再试，必要时调大模拟距离和视距。

## 自己运行脚本

在仓库根目录执行下面的命令，就能在 `out` 里看到门楼的预览图、方块清单和数据包。

```sh
node skills/plancraft-1201/scripts/convert.cjs skills/plancraft-1201/assets/gatehouse.scene.json gatehouse --out out
```

已有 [PlanCraft](https://github.com/GaborWnuk/PlanCraft) 导出的北向 `build.json`，可以直接转换。把下面的路径换成你的文件路径。

```sh
node skills/plancraft-1201/scripts/convert.cjs path/to/build.json temple --check
node skills/plancraft-1201/scripts/convert.cjs path/to/build.json temple --out out
```

`--check` 只检查，不写文件。`temple` 是建筑 ID，最多 33 个字符，以小写英文字母开头，可含小写字母、数字和下划线。脚本不会覆盖同名文件，再做一版时换个 ID 或输出目录。

[场景格式说明](skills/plancraft-1201/references/scene.md)里有一个能直接改的小例子。转换场景时还会得到 `pc_<id>.build.json`，以后可以单独拿它重新打包。

## 兼容性和实测

- 支持 Java 版 1.20.1 原版方块。遇到新版材料、数字方块编号、非空方块实体 NBT 或命令方块等特殊方块，脚本会停下来提示你。实体、箱子里的物品和复杂红石行为不在还原范围内。
- 每个模板的长、宽、高各不超过 32 格。切分时会避开门的上下两半。整座建筑的宽和深各不超过 256 格，总计最多 1,200 万格。场景最高 384 格，方块清单算上顶部空白可到 512 层，实际建筑仍要放得进主世界。
- 在 Forge 47.3.0 测试世界里，[Varso Tower 官方样例](https://github.com/GaborWnuk/PlanCraft/tree/b0746140cf378d7e03b16887ef64ff9d99991f86/buildings/varso-tower)拆成了 52 个模板。190,392 个方块的种类和位置全部对上。游戏重新计算了 105 处玻璃板和铁栏杆的连接。这次比对用的是原始方块清单，单张照片能还原多少细节还要看拍摄角度和清晰度。

用 `node --test test/convert.test.cjs` 运行测试。要从原版 1.20.1 数据报告重建方块属性表，运行 `node tools/extract-states.cjs path/to/reports/blocks.json`。

由 [RococoShinNaitosheido](https://github.com/RococoShinNaitosheido) 独立维护，采用 [MIT 许可证](LICENSE)。感谢 Gabor Wnuk 开发 [PlanCraft](https://github.com/GaborWnuk/PlanCraft)，仓库保留了[原项目许可声明](skills/plancraft-1201/assets/PlanCraft-LICENSE.txt)。本项目与 Mojang、微软及 PlanCraft 官方无隶属关系。

---

## English

[简体中文](#plancraft-1201-照着图片搭建筑)

### Build from a reference image with PlanCraft 1.20.1

Give a photo, sketch or game screenshot to an agent that can see images. It creates an editable Minecraft model, checks the proportions against your reference and exports a preview and a Java Edition 1.20.1 data pack.

Try asking it to widen the entrance of the [sample gatehouse](skills/plancraft-1201/assets/gatehouse.scene.json) by two blocks or change the roof to deepslate. The [preview](gatehouse.png) shows the model from an angle, from the front and from above. Glass, slabs and stairs appear as full cubes in approximate colors.

### Install

Send this to an assistant that supports Agent Skills.

> Install plancraft-1201 from <https://github.com/RococoShinNaitosheido/plancraft-1201-skill/tree/main/skills/plancraft-1201>. Check my Node.js version, run the bundled gatehouse example and show me the preview. Leave my saves untouched.

Alternatively, use the [Skills CLI](https://github.com/vercel-labs/skills) or copy the entire [skill folder](skills/plancraft-1201) into your agent's skills directory.

```sh
npx skills add RococoShinNaitosheido/plancraft-1201-skill --skill plancraft-1201
```

We recommend Node.js 24 LTS. The scripts use only the standard library and process models locally. For image input, your agent needs to see images, write files and run commands.

### Try a reference image

> $plancraft-1201 Build a temple from this picture. Keep the twin towers and roofline. Make the entrance nine blocks wide and leave a 31 × 31 area in the hall free of columns. Design the back yourself. Send me the preview, editable model and data pack.

A front view is enough to start. The agent will need to infer the depth, back and interior. A side view or one known dimension helps it get the scale right.

### Place the build

1. Create a superflat test world with commands enabled. Put the generated `pc_<id>-1.20.1.zip` in the world's `datapacks` folder and run `/reload`.
2. Check `PLACEMENT.txt` inside the ZIP for the footprint and allowed Y range at your feet. The build appears north of you.
3. Stand on a clear site and run the command in that file. For the bundled example, use `/function pc_gatehouse:place`.

**Placement replaces existing blocks and has no undo.** Empty cells leave the terrain intact. The pack never places a structure automatically. If the chunk check stalls, wait for nearby chunks to load or increase simulation and render distances.

### Run locally

From the repository root, generate the gatehouse preview, block list and data pack in `out`.

```sh
node skills/plancraft-1201/scripts/convert.cjs skills/plancraft-1201/assets/gatehouse.scene.json gatehouse --out out
```

If you already have a north-facing [PlanCraft](https://github.com/GaborWnuk/PlanCraft) export, replace the path below with your own `build.json`.

```sh
node skills/plancraft-1201/scripts/convert.cjs path/to/build.json temple --check
node skills/plancraft-1201/scripts/convert.cjs path/to/build.json temple --out out
```

`--check` validates without writing files. The build ID starts with a lowercase letter and accepts up to 33 lowercase letters, digits and underscores. Existing files are never overwritten. Choose a fresh ID or output directory for each revision.

See the [scene guide](skills/plancraft-1201/references/scene.md#english) for an editable example. Compiling a scene also creates `pc_<id>.build.json` for later conversions.

### Compatibility and tests

- Vanilla Java 1.20.1 blocks only. Unsupported materials, numeric block IDs, nonempty block entity NBT and special blocks such as command blocks stop conversion. Entities, container contents and complex redstone behavior are outside the scope of this tool.
- Templates span up to 32 blocks on each axis. Layer cuts keep both halves of doors together. Width and depth are limited to 256 blocks each, with 12 million cells overall. Scenes can be up to 384 blocks tall. Compiled files may include empty top layers up to 512 total layers. The occupied volume must fit the Overworld.
- In a Forge 47.3.0 test world, the [Varso Tower sample](https://github.com/GaborWnuk/PlanCraft/tree/b0746140cf378d7e03b16887ef64ff9d99991f86/buildings/varso-tower) used 52 templates. All 190,392 occupied cells matched the original block types and positions. Minecraft recalculated 105 pane and iron bar connections. This comparison used the original block list. Photo-based results depend on the view and visible detail.

Run `node --test test/convert.test.cjs` to test the converter. To rebuild the property table from a vanilla 1.20.1 data report, run `node tools/extract-states.cjs path/to/reports/blocks.json`.

An independent [MIT-licensed](LICENSE) project by [RococoShinNaitosheido](https://github.com/RococoShinNaitosheido). Thanks to Gabor Wnuk for [PlanCraft](https://github.com/GaborWnuk/PlanCraft). Its [license notice](skills/plancraft-1201/assets/PlanCraft-LICENSE.txt) is included. This project is independent of Mojang, Microsoft and PlanCraft.
