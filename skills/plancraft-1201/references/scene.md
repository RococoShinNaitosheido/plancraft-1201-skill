# 怎么写建筑模型

简体中文 · [English](#english)

用一个 `scene.json` 就能描述整座建筑。转换器会把它展开成 PlanCraft 使用的北向方块清单。下面是个小门房，正中间有一道拱门，两侧各开一扇窗。把 `dark_prismarine` 换成 `deepslate_tiles`，就能把屋顶换成深板岩瓦。

```json
{
  "size": [15, 12, 11],
  "notes": ["图上能看到中间的拱门和双坡屋顶。", "进深暂定为 11 格，后墙按正面宽度补齐。"],
  "palette": {"stone":"stone_bricks","tile":"dark_prismarine","lamp":"sea_lantern"},
  "colors": {"dark_prismarine":"#326963"},
  "parts": [
    {"block":"stone","from":[0,0,0],"to":[14,0,10]},
    {"shape":"walls","block":"stone","from":[1,1,1],"to":[13,6,9]},
    {"shape":"gable","block":"tile","from":[0,7,0],"to":[14,11,10],"axis":"z","hollow":true},
    {"shape":"arch","block":"air","from":[5,1,9],"to":[9,5,9]},
    {"repeat":[2,8,0,0],"parts":[
      {"block":"glass","from":[2,2,9],"to":[4,4,9]},
      {"block":"lamp","from":[3,5,9]}
    ]}
  ]
}
```

## 尺寸、朝向和材料

- `size` 依次填宽、高、深。坐标按 X、Y、Z 排列，从 0 开始，两端都算在内。上面的房子宽 15 格，X 从 0 到 14。
- 面朝北看正门时，X 越大越靠右，Y 越大越高，Z 越大越靠近你。把正门放在 Z 较大的一侧。定尺寸时记得给屋檐、台阶和塔尖留位置。
- 靠后写的部件会覆盖前面的部件。可以先搭墙，再用 `air` 挖出门洞。放进游戏时会跳过空气，所以门洞位置原本有石头的话，石头还会留在原地。
- `block` 可以填 `palette` 里的别名，也可以直接填原版方块名和属性，比如 `oak_stairs[facing=north,half=bottom]`。不确定拼法时查[方块属性表](../assets/states-1201.json)。`colors` 只改变预览颜色，键名要用实际方块名。
- 在 `notes` 里记下参考图中能看到什么、哪些尺寸是估算的。单个部件也能写 `note`。模型里不用存原图、文件路径或个人信息。

## 部件怎么排

单个部件至少需要 `block` 和 `from`。写了 `to` 就填到终点，不写就只放一格。用 `parts` 把几个部件编成一组，整组和单个部件都能平移或重复。

- `offset` 按 X、Y、Z 填平移量。分组嵌套时，平移量会逐层相加。
- `repeat` 依次填总次数和每次沿三个轴移动的格数。示例里的 `[2,8,0,0]` 会把窗户和灯一起放两次，第二组在第一组右侧 8 格。

| `shape` | 适合搭什么 |
| --- | --- |
| `box` | 默认的长方体，适合楼板、横梁、窗户，也能用来挖空。 |
| `walls` | 围一圈墙，地板和天花板另加。 |
| `line` | 连接起点和终点，适合斜撑和饰带。斜线上的方块有时只有角相接。 |
| `cylinder`、`ellipsoid`、`dome`、`cone` | 分别搭圆柱、椭球、穹顶和锥顶，竖直方向沿 Y 轴。穹顶从最宽的一圈往上收。 |
| `gable` | 双坡屋顶，屋脊沿 `axis` 延伸，默认是 `z`，也可以填 `x`。 |
| `hip` | 四面坡屋顶，屋脊沿长边延伸。 |
| `arch` | 沿 `axis` 方向延伸的圆拱，默认沿 `z`。先搭一个实心大拱，再用空气挖个小拱，就能留下门框。 |

屋顶和圆形部件可以加 `"hollow": true`。空心圆柱没有顶盖和底盖。空心部件会跳过内部，保留之前放好的方块。遇到不规则的墙面或雕花，可以分层用长方体和线段拼。放真正的门时要写出上下两半的方块状态，并在下面铺好地板。

## 检查预览

左边看整体，右上看正面，右下看屋顶。先对照参考图检查轮廓，再看进深和背面。玻璃、台阶、楼梯在预览里都按整格画，写入游戏的方块属性仍会保留。要确认屋里能走通，还得检查模型或进游戏试走。

宽、高、深上限依次为 256、384、256 格，总计最多 1,200 万格。部件可嵌套 12 层，单次最多重复 1,024 遍，展开后最多 20 万个部件。大体积部件反复重叠也会触发计算量限制。遇到这种情况，可以减少重复或把建筑分段。放置前还要检查主世界高度和模拟距离。

---

## English

### Editable building scenes

Create plain JSON. This is the skill's own authoring format. The converter compiles it into the north-facing block array format that PlanCraft writes.

```json
{
  "size": [15, 12, 11],
  "notes": ["The image shows a central arch and a gabled roof.", "The rear wall and 11-block depth are estimates."],
  "palette": {"stone":"stone_bricks","tile":"dark_prismarine","lamp":"sea_lantern"},
  "colors": {"dark_prismarine":"#326963"},
  "parts": [
    {"block":"stone","from":[0,0,0],"to":[14,0,10]},
    {"shape":"walls","block":"stone","from":[1,1,1],"to":[13,6,9]},
    {"shape":"gable","block":"tile","from":[0,7,0],"to":[14,11,10],"axis":"z","hollow":true},
    {"shape":"arch","block":"air","from":[5,1,9],"to":[9,5,9]},
    {"repeat":[2,8,0,0],"parts":[
      {"block":"glass","from":[2,2,9],"to":[4,4,9]},
      {"block":"lamp","from":[3,5,9]}
    ]}
  ]
}
```

### Coordinates and materials

- `size` is [width, height, depth]. Positions are integer [X,Y,Z], zero-based and inclusive. X increases to the right, Y up, Z toward a viewer looking north. Put the principal entrance at high Z. Leave room for eaves, spires and steps.
- Later parts override earlier ones. `air` cuts an opening in the model. Empty cells are omitted from the data pack and will not clear an existing building.
- A block can be an alias in `palette` or a vanilla name with optional namespace and states, such as `oak_stairs[facing=north,half=bottom]`. One alias resolves to one literal block. Use [the registry](../assets/states-1201.json) only when a name or state needs checking. Put optional preview-only hex colors under real block names, not aliases.
- `notes` is for source observations and inferred dimensions. A part can carry a `note`. Keep image bytes, file paths and personal information out of the model.

### Parts

A primitive has `block`, `from`, optional `to` and optional `shape`. Omitting `to` places a single cell. A group has `parts` in place of a primitive. Both allow `offset: [x,y,z]` and `repeat: [count,dx,dy,dz]`. Repeats include the original and translate the entire group by the step each time. Offsets accumulate inside groups.

| Shape | Use |
| --- | --- |
| `box` (default) | Solid volume, floor, beam, window, lintel or cutout. |
| `walls` | Four vertical perimeter walls. Add floors and ceilings separately. |
| `line` | Integer line for braces, sloped bands or stair runs. Diagonal blocks may touch only at their corners. |
| `cylinder`, `ellipsoid`, `dome`, `cone` | Elliptic footprint. The vertical axis is Y. A dome starts at its widest course. |
| `gable` | Pitched roof. The ridge follows `axis`, either `z` (default) or `x`. |
| `hip` | Slopes on all sides, with a ridge along the longer dimension. |
| `arch` | Round-headed solid extrusion along `axis` (default `z`). Use air to cut the opening. A wider solid arch underneath forms a border. |

Roofs and round shapes accept `hollow: true`. A hollow cylinder has no caps. Hollow shapes skip their interior instead of erasing prior work. For an unusual footprint or sculpted facade, decompose the silhouette into custom rows of boxes or line segments. For a real door supply both lower and upper block states and a supporting floor.

### Check the result

The preview shows isometric, front and top views. Materials are approximate colors. Glass, slabs, stairs and small details occupy whole preview cells. The compiled block states remain intact. Compare the observed silhouette against the matching view, then check depth and rear additions. For nontrivial interiors inspect the model or test in game before claiming a path is clear.

Scene limits are 256 × 384 × 256, 12 million cells total, 12 levels of parts, 1,024 repetitions per part and 200,000 expanded parts. There is an additional work limit for very dense overlapping volumes. Split larger structures into coordinated sections. The Overworld ceiling and a player's simulation distance can further constrain placement.
