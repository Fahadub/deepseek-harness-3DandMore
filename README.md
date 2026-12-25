# DeepSeek Harness 3D & More (`0.2.1-rc.2`)

English | [中文](README.zh.md)

<p align="center"><a href="docs/media/film.mp4"><img src="docs/media/film.webp" alt="Still models come alive, a landscape grows, a farm lives through a day" width="880"></a></p>

**Ask for a world and get one that moves.** An AI agent in your browser, 250 tools for 3D, 2D and games, a studio that gives a still model a skeleton and up to 16 clips, and a scene editor in which you can play. Everything except the language model runs on your own computer. Watch the [film](docs/media/film.mp4): two minutes, with music.

## Start

- **Get the files:** choose **Code → Download ZIP** above, or run `git clone --depth 1 https://github.com/Fahadub/deepseek-harness-3DandMore.git`.
- **Windows:** double-click `START.bat` (or `تشغيل-الهارنس-v5.bat`). The first start installs the dependencies and downloads Godot and Blender; later starts take seconds.
- **macOS and Linux:** run `./START.sh`. Install [Blender](https://www.blender.org) for the Animation Studio and [Godot](https://godotengine.org) for the Godot pages yourself.

You need Node.js 22 or newer and pnpm. Then open `http://127.0.0.1:3060`. More in the [quick start](QUICKSTART.md) and the [full guide in English and Arabic](README-v5.md).

## What is inside

| | |
|---|---|
| <img src="docs/images/animation-studio.webp" alt="Animation Studio" width="420"> | **Animation Studio** (`/tools/animate`). Choose a still model: people, animals with four legs, birds, fish, dragons, snakes, insects or objects. It gets a skeleton that fits its body and clips such as Idle, Walk, Run, Attack, Dance and Wave, as one light GLB for Three.js, Godot, Unity and Unreal. |
| <img src="docs/images/js-studio.webp" alt="JS Studio" width="420"> | **JS Studio** (`/tools/studio`). Place models in real size, set the time of day and the clouds, press play and walk through the scene. Export it as a page that runs anywhere, or copy the Three.js code. |
| <img src="docs/images/tool-run.webp" alt="A tool of the arsenal with its result" width="420"> | **250 tools.** 195 of them run from the page with one click and show the result in 3D: houses, trees, rock, eroded terrain, materials, sprites, sound. The agent uses the same tools in the chat. |
| <img src="docs/images/tools-hub-en.webp" alt="Tools Hub" width="420"> | **Tools Hub** (`/tools`). Files, live preview for computer, tablet and phone, versions, a board, Godot projects and 286 models that move in their cards. `Ctrl K` finds everything. English, Arabic and Chinese, dark and light. |

The agent does not use the bundled models unless you ask for them or switch them on.

<details>
<summary>The edition in numbers</summary>

> **Full 3D & Game Engineering Edition** (0 projects, 0 leftovers, pre-built & ready from scratch) — built on **DeepSeek Harness `0.2.1-rc.2`** with **250 Built-In 3D, 2D & Engineering Tools** (**55 core + 156 advanced 3D [80%] + 39 advanced 2D [20%]**, style-agnostic with zero design lock-in, exposed via API-safe workbenches & atomic pipeline chaining), **1M → 5M lossless context loop (`context_loop`)**, **5-layer offline programmatic vision (`visual_eye`)**, **headless Blender 4.5 + Godot 4.7.2 + Three.js + Solarus**, **286 opt-in GLB assets + interactive 3D viewer & Hide/Delete gallery**, **offline PBR/2D `studio_painter`**, **forensic `physics_and_camera_audit`**, **clean native `More / المزيد / 更多` integration**, **in-app completion / permission / stop notifications (bell inside Settings)**, and **live AR / EN / ZH UI localization**. The full list is in the [guide in English and Arabic](README-v5.md).

</details>

---

## Upstream core: DeepSeek Harness

DeepSeek Harness (`dsh`) is an open-source agent harness developed by [DeepSeek AI](https://deepseek.com).

It is built on an **everything-is-a-plugin** architecture and powered by [Cordis](https://github.com/cordiverse/cordis), whose design is described in [_A Programming Paradigm for Spatiotemporal Composability_](https://arxiv.org/abs/2608.25512).

Documentation: [https://deepseek-harness.github.io/deepseek-harness/](https://deepseek-harness.github.io/deepseek-harness/)

## Developer preview

DeepSeek Harness is in _developer preview_ and iterating rapidly. **THERE WILL BE COMPATIBILITY-BREAKING CHANGES.**

Review the [safety notice](SAFETY.md) before running the project.

## Run

### Run from `npm`

Install `Node.js`, then run:

```sh
npx @deepseek-ai/dsh web
```

The command starts the Web UI at `http://127.0.0.1:3080` by default and opens it in the default browser for a local launch. An SSH launch only prints the host URL because the SSH client or editor owns the local forwarded address. Pass `--no-open` to run the server without opening a browser. See [Web UI guide](docs/user/guide/index.md).

### Run from source

To run from a repository checkout:

```sh
git clone https://github.com/deepseek-ai/deepseek-harness.git
cd deepseek-harness
pnpm install
pnpm run build
pnpm dsh web
```

`pnpm run build` prepares the repository artifacts. `pnpm dsh web` uses those built artifacts without rebuilding.

## Community and support

- Submit feedback or bug reports through [GitHub Discussions](https://github.com/deepseek-ai/deepseek-harness/discussions).
- Add the [`dsh-plugin`](https://github.com/topics/dsh-plugin) topic to your plugin repository for discoverability.
- Join <a href="https://discord.gg/4MrtZUhpxg">DeepSeek Harness Discord community</a>.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Development

Start with the [development guide](docs/development.md) and [architecture documentation](docs/architecture.md).

`pnpm run dev:web` builds, serves, and rebuilds client bundles on source edits in one terminal, and `make help` lists the matching Make targets for Web and Desktop; the guide's application commands section owns the full table.

For agents, follow [AGENTS.md](AGENTS.md).

## Citation

```bibtex
@misc{deepseek-harness2026,
  title={DeepSeek Harness: Everything is a Plugin},
  author={DeepSeek-AI},
  year={2026},
  publisher={GitHub},
  howpublished={\url{https://github.com/deepseek-ai/deepseek-harness}},
}
```

## License

[MIT](LICENSE)

Third-party dependencies and their licenses are disclosed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
