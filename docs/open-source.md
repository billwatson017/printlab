# Open-source projects we can build on

## In use

| Project | What for |
|---|---|
| [Manifold](https://github.com/elalish/manifold) (`manifold-3d`, Apache-2.0) | Geometry kernel. Fast, guaranteed-watertight booleans in WASM, runs in the browser and Node. |
| [three.js](https://threejs.org) (MIT) | Browser viewer. |
| [fflate](https://github.com/101arrowz/fflate) (MIT) | Zipping 3MF files. |
| [Vite](https://vite.dev) (MIT) | Dev server; reloads the viewer when a model file is saved. |
| [opentype.js](https://github.com/opentypejs/opentype.js) (MIT) | Text → outlines → `CrossSection`, via `kit.text()` in models. |
| [Fredoka](https://fontsource.org/fonts/fredoka) via `@fontsource/fredoka` (SIL OFL 1.1) | Rounded bold font that prints cleanly at small sizes. |

## Worth adding next

| Project | Why |
|---|---|
| [OrcaSlicer](https://github.com/OrcaSlicer/OrcaSlicer) (AGPL-3.0) | The slicing engine behind Anycubic Slicer Next, whose CLI printlab drives for `npm run slice` and the Slice button (`scripts/slicer.ts`). We tried upstream OrcaSlicer 2.5.3 first: it slices for the Kobra X fine but cannot send jobs to it, so we use Anycubic's build. Installed separately, not bundled. |

| [ManifoldCAD](https://manifoldcad.org/docs/jsuser/) | Manifold's own browser editor and helper library — good reference for idioms (smooth/refine, warp, hulls). |
| [BOSL2](https://github.com/BelfrySCAD/BOSL2) (BSD-2) | The best OpenSCAD library for threads, gears, hinges, rounding. We can't call it directly, but its algorithms are a good reference to port. |
| [grunna/ha-anycubic-kobra-x-lan](https://github.com/grunna/ha-anycubic-kobra-x-lan) | Reverse-engineered LAN MQTT protocol for the Kobra X — a path to "send to printer" from this app. |

## Alternatives we considered

| Project | Notes |
|---|---|
| [OpenSCAD](https://openscad.org) | The classic code-CAD tool, huge model library. Slower CSG (Manifold is now its backend option) and a weaker language than TypeScript. |
| [build123d](https://github.com/gumyr/build123d) / [CadQuery](https://github.com/CadQuery/cadquery) (Python, OpenCascade) | True B-rep CAD: real fillets/chamfers on edges, STEP export. Most LLM text-to-CAD research uses CadQuery ([Text-to-CadQuery](https://arxiv.org/abs/2505.06507), [CAD-Coder](https://arxiv.org/pdf/2505.19713)). Heavier install; consider if we need STEP files or lots of edge fillets. |
| [replicad](https://replicad.xyz) | OpenCascade in the browser (JS). B-rep fillets in our current stack, at the cost of a ~10 MB WASM and slower booleans. |
| [JSCAD](https://openjscad.xyz) | Pure JS CSG. Simple, but slower and less robust than Manifold. |
