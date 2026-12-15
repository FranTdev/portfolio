// Sistema de archivos de la terminal.
// Todo lo que se ve en el sitio sale de aquí: agrega carpetas, archivos y enlaces.
//
//   dir(children)        carpeta
//   file(text)           archivo de texto (se lee con `cat`)
//   link(url, text?)     enlace (se abre con `open`, `cat` muestra la URL)
//   model(spec, text?)   pieza 3D (se ve con `view`). spec: { url: 'piezas/x.stl' } para un STL
//                        puesto en public/piezas/, o { kind: 'gear', teeth: 18 } para el engranaje.
//   project(load, text?) proyecto explorable en 3D (se abre con `enter`). load importa un
//                        blueprint JSON de src/blueprints/ (groups, nodes, links).

const dir = (children = {}) => ({ type: 'dir', children });
const file = (content) => ({ type: 'file', content });
const link = (url, content = '') => ({ type: 'link', url, content });
const model = (spec, content = '') => ({ type: 'model', ...spec, content });
const project = (load, content = '') => ({ type: 'project', load, content });

export const root = dir({
  'readme.txt': file(
`Welcome to CottonOS.

This console holds my work: software, mechanical parts,
electronics, games and whatever I am learning at the moment.

Browse with  ls,  cd  and  cat.  Type  help  for all commands.`
  ),

  'about.txt': file(
`Francisco S. Tabares U.
Engineer.

I build things to understand how they work: software,
machines, mechanical parts and games.`
  ),

  projects: dir({
    'CottonOS.prj': project(() => import('./blueprints/cottonos.json'), 'This site, as a live blueprint.'),
    'Algorithms.lnk': link('https://github.com/FranTdev/Algorithms', 'Sorting algorithms in C# with xUnit tests and benchmarks.'),
    'TinyLM.lnk': link('https://github.com/FranTdev/TinyLM', 'Local LLM inference service in a minimal hardened container.'),
    'todo-api-fastapi.lnk': link('https://github.com/FranTdev/todo-api-fastapi', 'REST API with FastAPI and clean architecture.'),
    'Unity2DBackend.lnk': link('https://github.com/FranTdev/Unity2DBackend', 'Real-time multiplayer backend for Unity.'),
    'WebSocketServer.lnk': link('https://github.com/FranTdev/WebSocketServer', 'Low-latency WebSocket server in .NET.'),
  }),

  parts: dir({
    'spur-gear.3d': model({ kind: 'gear', teeth: 18 }, 'Spur gear, 18 teeth, 5 lightening holes.'),
  }),

  links: dir({
    'github.lnk': link('https://github.com/FranTdev'),
    'linkedin.lnk': link('https://www.linkedin.com/in/franciscotdev2003/'),
  }),
});
