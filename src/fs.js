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
//   world(load, meta)    mundo 3D propio de un proyecto (se abre con `enter`). load importa un
//                        módulo de src/worlds/. meta: { title, line, repo?, demo?, blueprint? }.
//                        Sin repo, el mundo dice "Private repository".

const dir = (children = {}) => ({ type: 'dir', children });
const file = (content) => ({ type: 'file', content });
const link = (url, content = '') => ({ type: 'link', url, content });
const model = (spec, content = '') => ({ type: 'model', ...spec, content });
const project = (load, content = '') => ({ type: 'project', load, content });
const world = (load, meta) => ({ type: 'world', load, ...meta, content: meta.line });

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
    'Algorithms.prj': world(() => import('./worlds/algorithms.js'), {
      title: 'Algorithms',
      line: 'Four sorting algorithms in C#, with xUnit tests and BenchmarkDotNet.',
      repo: 'https://github.com/FranTdev/Algorithms',
      demo: 'Four lanes sort the same numbers with the same steps as the C# code.',
    }),
    'chatguard-ml.prj': world(() => import('./worlds/chatguard.js'), {
      title: 'chatguard-ml',
      line: 'A Rust service that checks chat messages for spam, insults and hate.',
      demo: 'Flagged messages turn red and drop into quarantine. Clean ones go on to the chat.',
      blueprint: () => import('./blueprints/chatguard-ml.json'),
    }),
    'Ritmo.prj': world(() => import('./worlds/ritmo.js'), {
      title: 'Ritmo',
      line: 'An Android app for habits, tasks and focus sessions. No longer maintained.',
      demo: 'Real screenshots of the app. The orbs are its 10 theme colors.',
      blueprint: () => import('./blueprints/ritmo.json'),
    }),
    'TinyLM.prj': world(() => import('./worlds/tinylm.js'), {
      title: 'TinyLM',
      line: 'Runs a small language model on the CPU inside Docker.',
      repo: 'https://github.com/FranTdev/TinyLM',
      demo: 'Tokens leave the CPU one by one, like the streamed answer of the API.',
    }),
    'todo-api-fastapi.prj': world(() => import('./worlds/todo.js'), {
      title: 'todo-api-fastapi',
      line: 'A to-do REST API with FastAPI, SQLModel and tests.',
      repo: 'https://github.com/FranTdev/todo-api-fastapi',
      demo: 'Requests arrive as envelopes and come back stamped with their status code.',
    }),
    'Unity2DBackend.prj': world(() => import('./worlds/unity2d.js'), {
      title: 'Unity2DBackend',
      line: 'A SignalR server and Unity scripts for 2D multiplayer games.',
      repo: 'https://github.com/FranTdev/Unity2DBackend',
      demo: 'Players walk the Lobby. The yellow ring is the 10-unit range of proximity chat.',
      blueprint: () => import('./blueprints/unity2dbackend.json'),
    }),
    'WebSocketServer.prj': world(() => import('./worlds/websocket.js'), {
      title: 'WebSocketServer',
      line: 'A multiplayer game server on plain .NET WebSockets and SQLite.',
      repo: 'https://github.com/FranTdev/WebSocketServer',
      demo: 'Players connect and drop. Each light is a packet with its op code.',
    }),
  }),

  parts: dir({
    'spur-gear.3d': model({ kind: 'gear', teeth: 18 }, 'Spur gear, 18 teeth, 5 lightening holes.'),
  }),

  links: dir({
    'github.lnk': link('https://github.com/FranTdev'),
    'linkedin.lnk': link('https://www.linkedin.com/in/franciscotdev2003/'),
  }),
});
