# Editable building scenes

Create plain JSON. This is the skill's own authoring format. The converter compiles it into the north-facing block array format that PlanCraft writes.

```json
{
  "size": [15, 12, 11],
  "notes": ["Visible — central arch and gabled roof", "Assumed — 11-block depth and rear wall"],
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

## Coordinates and materials

- `size` is [width, height, depth]. Positions are integer [X,Y,Z], zero-based and inclusive. X increases to the right, Y up, Z toward a viewer looking north. Put the principal entrance at high Z. Leave room for eaves, spires and steps.
- Later parts override earlier ones. `air` cuts an opening in the model. Empty cells are omitted from the data pack and will not clear an existing building.
- A block can be an alias in `palette` or a vanilla name with optional namespace and states, such as `oak_stairs[facing=north,half=bottom]`. One alias resolves to one literal block. Use [the registry](../assets/states-1201.json) only when a name or state needs checking. Put optional preview-only hex colors under real block names, not aliases.
- `notes` is for source observations and inferred dimensions. A part can carry a `note`. Keep image bytes, file paths and personal information out of the model.

## Parts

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

## Check the result

The preview shows isometric, front and top views. Materials are approximate colors. Glass, slabs, stairs and small details occupy whole preview cells. The compiled block states remain intact. Compare the observed silhouette against the matching view, then check depth and rear additions. For nontrivial interiors inspect the model or test in game before claiming a path is clear.

Scene limits are 256 × 384 × 256, 12 million cells total, 12 levels of parts, 1,024 repetitions per part and 200,000 expanded parts. There is an additional work limit for very dense overlapping volumes. Split larger structures into coordinated sections. The Overworld ceiling and a player's simulation distance can further constrain placement.
