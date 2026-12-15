// Vista rápida: el mismo contenido de fs.js como una hoja de referencia, sin terminal.
// Se abre con el botón "Quick view" o con ?view=quick en la URL.

import { root } from './fs.js';

// los enlaces conservan su nombre real (p. ej. el nombre del repositorio)
const title = (name) => {
  if (name.endsWith('.lnk')) return name.slice(0, -4);
  const base = name.replace(/\.(txt|3d)$/, '').replace(/[-_]/g, ' ');
  return base.charAt(0).toUpperCase() + base.slice(1);
};

// el readme explica la terminal: en la vista rápida no aplica
const SKIP = new Set(['readme.txt']);

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

function entry(name, node, path, api, dialog) {
  const li = el('li', 'entry');
  if (node.type === 'link') {
    const a = el('a', 'entry-title', title(name));
    a.href = node.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    li.append(a);
    if (node.content) li.append(el('p', 'entry-desc', node.content));
    li.append(el('span', 'entry-meta', node.url.replace(/^https?:\/\/(www\.)?/, '')));
  } else if (node.type === 'model') {
    li.append(el('span', 'entry-title', title(name)));
    if (node.content) li.append(el('p', 'entry-desc', node.content));
    const b = el('button', 'entry-action', 'View in 3D');
    b.type = 'button';
    b.addEventListener('click', () => {
      dialog.close();
      api.run(`view ~/${path}`);
    });
    li.append(b);
  } else if (node.type === 'world') {
    li.append(el('span', 'entry-title', node.title));
    li.append(el('p', 'entry-desc', node.line));
    if (node.repo) {
      const a = el('a', 'entry-meta', node.repo.replace(/^https?:\/\/(www\.)?/, ''));
      a.href = node.repo;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      li.append(a);
    } else {
      li.append(el('span', 'entry-meta', 'Private repository'));
    }
    const b = el('button', 'entry-action', 'Enter in 3D');
    b.type = 'button';
    b.addEventListener('click', () => {
      dialog.close();
      api.run(`enter ~/${path}`);
    });
    li.append(b);
  } else if (node.type === 'project') {
    li.append(el('span', 'entry-title', name.replace(/\.prj$/, '')));
    if (node.content) li.append(el('p', 'entry-desc', node.content));
    const b = el('button', 'entry-action', 'Enter blueprint');
    b.type = 'button';
    b.addEventListener('click', () => {
      dialog.close();
      api.run(`enter ~/${path}`);
    });
    li.append(b);
  } else if (node.type === 'file') {
    li.append(el('span', 'entry-title', title(name)));
    li.append(el('p', 'entry-desc pre', node.content));
  } else {
    li.append(el('span', 'entry-title', title(name) + '/'));
  }
  return li;
}

export function initQuick(api) {
  const dialog = document.getElementById('quick');
  const body = document.getElementById('quick-body');
  const nav = document.getElementById('quick-nav');

  for (const [name, node] of Object.entries(root.children)) {
    if (SKIP.has(name)) continue;
    const id = 'q-' + name.replace(/\W+/g, '-');
    const section = el('section', 'q-section');
    section.id = id;
    section.append(el('h2', null, title(name)));
    if (node.type === 'file') {
      section.append(el('p', 'pre', node.content));
    } else if (node.type === 'dir') {
      const list = el('ul', 'entries');
      for (const [n, child] of Object.entries(node.children)) list.append(entry(n, child, `${name}/${n}`, api, dialog));
      if (!list.children.length) section.append(el('p', 'muted', 'Nothing here yet.'));
      else section.append(list);
    } else {
      const list = el('ul', 'entries');
      list.append(entry(name, node, name, api, dialog));
      section.append(list);
    }
    body.append(section);

    const a = el('a', null, title(name));
    a.href = '#' + id;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    nav.append(a);
  }

  const open = () => {
    dialog.showModal();
    body.scrollTop = 0;
  };
  document.getElementById('quick-open').addEventListener('click', open);
  document.getElementById('quick-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  // al cerrar, el teclado vuelve a la terminal
  dialog.addEventListener('close', () => api.focus());

  if (new URLSearchParams(location.search).get('view') === 'quick') open();
}
