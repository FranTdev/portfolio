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
- `enter` opens a project blueprint: the parts of a project as 3D blocks with links between them.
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

## Files

- `src/main.js`: the terminal, the commands and power on and off.
- `src/panel.js`: places the live lamps and buttons over the console image
  (`src/console-spots.json`, `public/console/`).
- `src/viewer.js`: the 3D part viewer. It loads three.js the first time you use `view`.
- `src/space.js`: the 3D blueprint view.
- `src/quick.js`: the Quick view.
- `src/crt.css`, `src/warp.js`: the screen effects.
- `design/console.blend`: the Blender file for the console render.

Every push to `main` deploys the site to GitHub Pages (`.github/workflows/deploy.yml`).
