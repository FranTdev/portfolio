// PostsSection.js — Bitácora de avances / Evidence log.
//
// Cada entrada se define en `src/data/{es,en}/posts.json` y su cuerpo acepta
// un subconjunto seguro de Markdown:
//   ## / ### Encabezados        - / * Listas       1. Listas numeradas
//   > Cita                      `código` inline    ``` bloques de código ```
//   **negrita**                 *cursiva*          [texto](url)
//   ![descripción](evidence/ruta.png)  → figura con caption
//
// Las imágenes viven en `public/evidence/...` (ver public/evidence/README.md).

import { escapeHtml, safeUrl, resolveAsset } from '../utils/dom.js';

// ─── Markdown mínimo y seguro ────────────────────────────────────────────────

function renderInline(raw) {
  let s = escapeHtml(raw);

  // Enlaces [texto](url)
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, text, url) => {
    const href = safeUrl(url);
    const external = /^https?:/i.test(href);
    const rel = external ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${href}"${rel} class="text-primary underline decoration-primary/40 hover:decoration-primary transition-colors">${text}</a>`;
  });

  // Negrita
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong class="text-on-surface font-semibold">$1</strong>');
  // Código inline
  s = s.replace(/`([^`]+)`/g, '<code class="font-code-sm text-[0.85em] bg-surface-container-high text-primary px-1.5 py-0.5 rounded border border-white/5">$1</code>');
  // Cursiva
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');

  return s;
}

function renderFigure(alt, src) {
  const caption = alt ? `<figcaption class="font-code-sm text-xs text-text-muted mt-3 text-center">${escapeHtml(alt)}</figcaption>` : '';
  return `
    <figure class="my-8">
      <img src="${resolveAsset(src)}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async"
           class="w-full rounded-xl border border-white/10 bg-surface-container-low object-contain" />
      ${caption}
    </figure>
  `;
}

export function renderMarkdown(markdown) {
  const lines = String(markdown ?? '').replace(/\r\n/g, '\n').split('\n');
  let html = '';
  let paragraph = [];
  let i = 0;

  const flushParagraph = () => {
    if (paragraph.length) {
      html += `<p class="font-body-md text-[15px] leading-relaxed text-on-surface-variant mb-5">${renderInline(paragraph.join(' '))}</p>`;
      paragraph = [];
    }
  };

  while (i < lines.length) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    // Bloque de código
    if (line.startsWith('```')) {
      flushParagraph();
      const language = line.slice(3).trim();
      const buffer = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        buffer.push(lines[i]);
        i++;
      }
      i++; // saltar cierre
      const langBadge = language
        ? `<span class="font-code-sm text-[10px] uppercase tracking-widest text-text-muted">${escapeHtml(language)}</span>`
        : '';
      html += `
        <div class="my-6">
          ${langBadge}
          <pre class="bg-surface-main border border-white/5 rounded-xl p-4 overflow-x-auto mt-2"><code class="font-code-sm text-[13px] text-on-surface-variant whitespace-pre">${escapeHtml(buffer.join('\n'))}</code></pre>
        </div>`;
      continue;
    }

    if (!line) {
      flushParagraph();
      i++;
      continue;
    }

    if (line.startsWith('### ')) {
      flushParagraph();
      html += `<h4 class="font-headline-lg-mobile text-lg text-on-surface font-bold mt-7 mb-3">${renderInline(line.slice(4))}</h4>`;
      i++;
      continue;
    }
    if (line.startsWith('## ') || line.startsWith('# ')) {
      flushParagraph();
      const text = line.startsWith('## ') ? line.slice(3) : line.slice(2);
      html += `<h3 class="font-headline-lg-mobile text-xl text-on-surface font-bold mt-8 mb-3">${renderInline(text)}</h3>`;
      i++;
      continue;
    }

    // Imagen aislada en su propia línea
    const imageMatch = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (imageMatch) {
      flushParagraph();
      html += renderFigure(imageMatch[1], imageMatch[2]);
      i++;
      continue;
    }

    // Cita
    if (line.startsWith('> ')) {
      flushParagraph();
      const quote = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quote.push(lines[i].trim().slice(2));
        i++;
      }
      html += `<blockquote class="border-l-2 border-primary/50 bg-surface-container-low rounded-r-lg px-5 py-3 my-6 text-on-surface-variant italic">${renderInline(quote.join(' '))}</blockquote>`;
      continue;
    }

    // Lista con viñetas
    if (/^[-*]\s+/.test(line)) {
      flushParagraph();
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      html += `<ul class="flex flex-col gap-2 my-5">${items
        .map((item) => `<li class="flex items-start gap-2 text-on-surface-variant font-body-md text-[15px] leading-relaxed"><span class="text-primary mt-0.5 font-bold select-none">›</span><span>${renderInline(item)}</span></li>`)
        .join('')}</ul>`;
      continue;
    }

    // Lista numerada
    if (/^\d+\.\s+/.test(line)) {
      flushParagraph();
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      html += `<ol class="flex flex-col gap-2 my-5 list-decimal list-inside marker:text-primary marker:font-bold">${items
        .map((item) => `<li class="text-on-surface-variant font-body-md text-[15px] leading-relaxed">${renderInline(item)}</li>`)
        .join('')}</ol>`;
      continue;
    }

    paragraph.push(line);
    i++;
  }

  flushParagraph();
  return html;
}

// ─── Helpers de formato ──────────────────────────────────────────────────────

function formatDate(isoDate, locale) {
  if (!isoDate) return '';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return escapeHtml(isoDate);
  return parsed.toLocaleDateString(locale === 'en' ? 'en-US' : 'es-CO', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

function tagsHtml(tags) {
  return (tags || [])
    .map((tag) => `<span class="bg-surface-container text-on-surface-variant font-code-sm text-[11px] px-2.5 py-1 rounded border border-white/5">${escapeHtml(tag)}</span>`)
    .join('');
}

function coverHtml(post, fallbackLabel) {
  if (post.cover) {
    return `<img src="${resolveAsset(post.cover)}" alt="${escapeHtml(post.title)}" loading="lazy" decoding="async"
              class="w-full h-48 object-cover rounded-xl border border-white/5 bg-surface-container-low" />`;
  }
  return `<div class="w-full h-48 rounded-xl border border-white/5 bg-gradient-to-br from-primary/15 via-surface-container-high to-secondary/10 flex items-center justify-center">
            <span class="font-code-sm text-xs uppercase tracking-widest text-text-muted">${escapeHtml(fallbackLabel)}</span>
          </div>`;
}

// ─── Render ──────────────────────────────────────────────────────────────────

export function renderPostsSection(postsData, uiData, currentLang = 'es') {
  const t = uiData.blog || {};
  const posts = [...(postsData || [])].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  if (posts.length === 0) {
    return `
      <section id="blog" class="w-full max-w-7xl mx-auto px-margin-mobile md:px-margin-desktop py-24">
        <div class="flex flex-col gap-3 mb-10">
          <div class="flex items-center gap-2 text-primary font-code-sm text-xs uppercase tracking-widest">
            <span class="material-symbols-outlined text-[18px]">photo_library</span>
            <span>${escapeHtml(t.eyebrow || 'EVIDENCE LOG')}</span>
          </div>
          <h2 class="font-headline-lg text-3xl md:text-4xl text-on-surface font-bold tracking-tight">${escapeHtml(t.title || 'Bitácora')}</h2>
          <p class="font-code-sm text-code-sm text-text-muted">${escapeHtml(t.subtitle || '')}</p>
        </div>
        <div class="py-16 text-center font-code-sm text-text-muted border border-dashed border-white/10 rounded-2xl">${escapeHtml(t.empty || 'Sin publicaciones todavía.')}</div>
      </section>
    `;
  }

  const cards = posts.map((post) => `
    <article data-post-id="${escapeHtml(post.id)}"
             class="post-card group cursor-pointer bg-surface-card border border-white/5 rounded-2xl p-6 flex flex-col gap-5 shadow-lg hover:border-primary/30 hover:shadow-[0_0_30px_rgba(78,222,163,0.12)] hover:-translate-y-1 transition-all">
      ${coverHtml(post, t.coverPlaceholder || 'EVIDENCIA')}
      <div class="flex flex-wrap items-center gap-3 font-code-sm text-[11px] text-text-muted">
        <span class="flex items-center gap-1.5">
          <span class="material-symbols-outlined text-[14px] text-primary">calendar_today</span>
          ${formatDate(post.date, currentLang)}
        </span>
        ${post.readingTime ? `<span class="flex items-center gap-1.5"><span class="material-symbols-outlined text-[14px] text-primary">schedule</span>${escapeHtml(post.readingTime)}</span>` : ''}
      </div>
      <h3 class="font-headline-lg-mobile text-xl text-on-surface font-bold group-hover:text-primary transition-colors leading-snug">${escapeHtml(post.title)}</h3>
      <p class="font-body-md text-sm text-text-muted leading-relaxed flex-1">${escapeHtml(post.summary)}</p>
      <div class="flex flex-wrap gap-2">${tagsHtml(post.tags)}</div>
      <div class="flex items-center gap-2 text-primary font-label-caps text-label-caps font-bold pt-4 border-t border-white/5">
        ${escapeHtml(t.readMore || 'Leer más')}
        <span class="material-symbols-outlined text-[18px] group-hover:translate-x-1 transition-transform">arrow_forward</span>
      </div>
    </article>
  `).join('');

  return `
    <section id="blog" class="relative w-full max-w-7xl mx-auto px-margin-mobile md:px-margin-desktop py-24 flex flex-col gap-12">
      <div class="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div class="flex flex-col gap-3">
          <div class="flex items-center gap-2 text-primary font-code-sm text-xs uppercase tracking-widest">
            <span class="material-symbols-outlined text-[18px]">photo_library</span>
            <span>${escapeHtml(t.eyebrow || 'EVIDENCE LOG')}</span>
          </div>
          <h2 class="font-headline-lg text-3xl md:text-4xl text-on-surface font-bold tracking-tight">${escapeHtml(t.title || 'Bitácora')}</h2>
          <p class="font-code-sm text-code-sm text-text-muted max-w-2xl">${escapeHtml(t.subtitle || '')}</p>
        </div>
        <span class="font-code-sm text-xs text-text-muted border border-white/10 rounded-full px-4 py-2 w-fit">${posts.length} ${escapeHtml(t.countLabel || 'entradas')}</span>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-bento-gap">
        ${cards}
      </div>
    </section>

    <!-- Modal de lectura -->
    <div id="post-modal" class="fixed inset-0 z-[100] hidden items-center justify-center p-4 md:p-8" role="dialog" aria-modal="true">
      <div id="post-modal-overlay" class="absolute inset-0 bg-black/70 backdrop-blur-sm"></div>
      <div class="relative w-full max-w-3xl max-h-[88vh] bg-surface-card border border-white/10 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div class="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/5 bg-surface-container/50">
          <span class="font-code-sm text-[11px] uppercase tracking-widest text-primary">${escapeHtml(t.readingLabel || 'Bitácora')}</span>
          <button id="post-modal-close" aria-label="${escapeHtml(t.close || 'Cerrar')}"
                  class="flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container-high transition-colors">
            <span class="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <div id="post-modal-body" class="px-6 md:px-10 py-8 overflow-y-auto"></div>
      </div>
    </div>
  `;
}

// ─── Listeners ───────────────────────────────────────────────────────────────

export function setupPostsListeners(postsData, uiData, currentLang = 'es') {
  const t = uiData.blog || {};
  const modal = document.getElementById('post-modal');
  const modalBody = document.getElementById('post-modal-body');
  const modalClose = document.getElementById('post-modal-close');
  const overlay = document.getElementById('post-modal-overlay');
  if (!modal || !modalBody) return;

  const postsById = new Map((postsData || []).map((p) => [p.id, p]));

  function openPost(post) {
    const links = (post.links || []).map((l) =>
      `<a href="${safeUrl(l.url)}" target="_blank" rel="noopener noreferrer"
          class="inline-flex items-center gap-2 bg-surface-container-high text-primary font-label-caps text-label-caps px-4 py-2.5 rounded-lg hover:bg-surface-container-highest transition-colors border border-primary/20">
        <span class="material-symbols-outlined text-[18px]">${escapeHtml(l.icon || 'link')}</span>${escapeHtml(l.label)}
      </a>`
    ).join('');

    modalBody.innerHTML = `
      <div class="flex flex-col gap-4 mb-6">
        <div class="flex flex-wrap items-center gap-3 font-code-sm text-[11px] text-text-muted">
          <span class="flex items-center gap-1.5"><span class="material-symbols-outlined text-[14px] text-primary">calendar_today</span>${formatDate(post.date, currentLang)}</span>
          ${post.readingTime ? `<span class="flex items-center gap-1.5"><span class="material-symbols-outlined text-[14px] text-primary">schedule</span>${escapeHtml(post.readingTime)}</span>` : ''}
        </div>
        <h2 class="font-headline-lg text-2xl md:text-3xl text-on-surface font-bold leading-tight">${escapeHtml(post.title)}</h2>
        <p class="font-body-md text-on-surface-variant leading-relaxed">${escapeHtml(post.summary)}</p>
        <div class="flex flex-wrap gap-2">${tagsHtml(post.tags)}</div>
      </div>
      <div class="border-t border-white/5 pt-2">${renderMarkdown(post.body)}</div>
      ${links ? `<div class="flex flex-wrap gap-3 mt-8 pt-6 border-t border-white/5">${links}</div>` : ''}
    `;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    document.body.style.overflow = '';
  }

  document.querySelectorAll('.post-card').forEach((card) => {
    card.addEventListener('click', () => {
      const post = postsById.get(card.getAttribute('data-post-id'));
      if (post) openPost(post);
    });
  });

  modalClose?.addEventListener('click', closeModal);
  overlay?.addEventListener('click', closeModal);

  // Un único listener global (se reemplaza en cada re-render para evitar fugas)
  if (window.__postsEscHandler) {
    document.removeEventListener('keydown', window.__postsEscHandler);
  }
  window.__postsEscHandler = (e) => {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeModal();
  };
  document.addEventListener('keydown', window.__postsEscHandler);
}
