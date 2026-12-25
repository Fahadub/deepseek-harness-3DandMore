# Licences of the bundled three.js files

All files come unchanged from the npm package `three@0.160.0`, except the entries marked *separate*. `libs/draco/` holds the decoder that the package keeps in `libs/draco/gltf/`.

| Files | Project | Licence |
| --- | --- | --- |
| `three.module.js`, `examples/jsm/**` | [three.js](https://github.com/mrdoob/three.js) — © 2010-2023 three.js authors | MIT |
| `examples/jsm/libs/meshopt_decoder.module.js` | [meshoptimizer](https://github.com/zeux/meshoptimizer) — © 2016-2022 Arseny Kapoulkine | MIT |
| `examples/jsm/libs/meshopt_simplifier.module.js` *separate* (npm `meshoptimizer@1.3.0`) | [meshoptimizer](https://github.com/zeux/meshoptimizer) — © 2016-2026 Arseny Kapoulkine | MIT |
| `examples/jsm/libs/draco/` | [Draco](https://github.com/google/draco) — Google | Apache-2.0 |
| `examples/jsm/libs/basis/` | [Basis Universal](https://github.com/BinomialLLC/basis_universal) — Binomial LLC | Apache-2.0 |
| `examples/jsm/libs/ktx-parse.module.js` | [KTX-Parse](https://github.com/donmccurdy/KTX-Parse) — Don McCurdy | MIT |
| `examples/jsm/libs/zstddec.module.js` | [zstddec](https://github.com/donmccurdy/zstddec) — Don McCurdy | MIT |
| `examples/jsm/libs/stats.module.js` | part of three.js | MIT |
| `examples/jsm/libs/physics/` *separate* | [Rapier](https://github.com/dimforge/rapier.js) — Dimforge | Apache-2.0 |
| `examples/jsm/libs/pathfinding/`, `examples/jsm/libs/touch/` *separate* | [three-pathfinding](https://github.com/donmccurdy/three-pathfinding), [nippleJS](https://github.com/yoannmoinet/nipplejs) | MIT |

The full texts are in the linked projects: [MIT of three.js](https://github.com/mrdoob/three.js/blob/r160/LICENSE), [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0).
