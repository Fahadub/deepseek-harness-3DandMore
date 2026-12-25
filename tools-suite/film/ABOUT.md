# The two-minute film

`docs/media/film.mp4` is drawn by the harness itself: every scene is a three.js page that computes any moment
of the film from its time alone, so it is drawn picture by picture and looks the same on every computer.

| Seconds | What is seen | Where it comes from |
| --- | --- | --- |
| 0 to 7 | A wish is typed into the chat | recording of the chat page |
| 7 to 28 | A still guard gets a skeleton and uses all of its clips | Auto Animator |
| 28 to 40 | Eight different bodies come alive | Auto Animator |
| 40 to 48 | The library | the moving pictures in `asset-thumbs/` |
| 48 to 56 | Mountains, lakes, a forest and a village grow | `terrain_heightmap_gen`, `terrain_hydraulic_erode`, `world_scatter_poisson`, `world_foliage_tree_gen`, `world_building_grammar` |
| 56 to 71 | Animation Studio, a tool, the hub, the JS Studio | recordings of the pages |
| 71 to 92 | A farm from sunrise to night | library, Auto Animator, sky of the JS Studio (`web/stage.js`) |
| 92 to 114 | A village by night, a temple, a dance | the same |
| 114 to 120 | Name and address | |

The scenes were written for the film. They show what the parts of the harness can do together; they are not the answer to one request in the chat.

## Making it again

You need Playwright with Chromium, ffmpeg and Blender, a running harness and an empty folder for the project.

```bash
node tools-suite/start.mjs --port 13060 --no-open
```

```bash
node tools-suite/film/make.cjs all --server "http://127.0.0.1:13060/?token=..." --project /path/to/empty-folder
```

`all` runs these steps, which can also be run one at a time:

| Step | What it does |
| --- | --- |
| `actors` | gives the characters their skeletons, about half a minute each |
| `land` | runs the terrain, tree and house tools |
| `scene` | writes the farm that the JS Studio opens |
| `record` | films the pages of the harness |
| `draw` | draws the pictures of the film; `--from 70 --to 92` draws one part, `--width 640 --fps 10` makes a quick draft |
| `encode` | writes `docs/media/film.mp4` without sound, and the short `film.webp` for the front page |
| `music` | puts the track given with `--music file.mp3` under the film; the pictures are not encoded again |

The music was made for this film at 150 beats a minute, so that one creature is seen for exactly one bar. `make.cjs` holds
the seconds at which its parts begin; the track itself is not in the repository.

`draw` keeps pictures that exist, so an interrupted run goes on where it stopped. Delete the pictures of a part to draw it again.

## Models by others

Some models of the library are samples of the Khronos Group (`Fox`, `Duck`, `BarramundiFish`, `ABeautifulGame` and others). Their authors and licences are listed in
[glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/Models.md). Models with a protected brand or without permission for commercial use, and weapons, are left out of the film.
