# CottonOS

My portfolio, made to look like an old control console with a CRT screen. You browse my
work with terminal commands.

Live site: https://frantdev.github.io/portfolio/

I wanted a portfolio that feels like a machine you use, not a page you scroll. It also lets me
show mechanical parts and project diagrams in 3D, not only links.

## What it does

- A terminal with `ls`, `cd`, `cat`, `help`, history and tab completion.
- `open` opens a link, for example a GitHub repo.
- `view` shows a 3D part as green edges, like a vector CAD screen. You can drag to rotate it.
- `enter` opens a project. Most projects have their own small 3D world that shows what the
  project does. For example, the sorting algorithms race each other, and the chat filter sends
  bad messages to quarantine. Each world says what is a demo. CottonOS itself opens as a
  blueprint: the parts of the project as 3D blocks with links between them.
- The console is a render made in Blender. Lamps, switches and buttons on it work: sound on or
  off, screen curvature, and green, amber or white text.
- A "Quick view" button (or `?view=quick` in the URL) shows the same content as a simple page,
  without the terminal.
- Sounds are made with Web Audio, so there are no audio files. They are off by default.

## How to run it

You need Node.js (the deploy uses Node 22).

```bash
npm install
npm run dev
npm run build    # output in dist/
```

## How to add content

Everything on the site comes from `src/fs.js`, a small file system:

- `file(text)`: text, read with `cat`.
- `link(url, text)`: a link, opened with `open`.
- `model(spec, text)`: a 3D part, shown with `view`. Use `{ url: 'piezas/part.stl' }` for an STL
  file in `public/piezas/`.
- `project(() => import('./blueprints/name.json'), text)`: a blueprint, opened with `enter`.
  `src/blueprints/cottonos.json` is an example.
- `world(() => import('./worlds/name.js'), { title, line, repo, demo, blueprint })`: a 3D world,
  opened with `enter`. Leave out `repo` for a private project. `blueprint` is optional and adds
  a button to open the blueprint from the world. `src/worlds/runtime.js` explains what a world
  module exports.

## Files

- `src/main.js`: the terminal, the commands and power on and off.
- `src/panel.js`: places the live lamps and buttons over the console image
  (`src/console-spots.json`, `public/console/`).
- `src/viewer.js`: the 3D part viewer. It loads three.js the first time you use `view`.
- `src/space.js`: the 3D blueprint view.
- `src/worlds/`: the project worlds. `runtime.js` has the shared renderer, camera, CRT effect and
  exit. Each other file is one world, and the browser loads it only when you enter it.
  `public/worlds/` has the images they use.
- `src/quick.js`: the Quick view.
- `src/crt.css`, `src/warp.js`: the screen effects.
- `design/console.blend`: the Blender file for the console render.

Every push to `main` deploys the site to GitHub Pages (`.github/workflows/deploy.yml`).
