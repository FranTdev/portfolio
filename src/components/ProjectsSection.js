import { escapeHtml, resolveAsset } from '../utils/dom.js';

export function renderProjectsSection(projectsData, uiData) {
  const f = uiData.projects.filters;
  return `
    <section class="w-full max-w-7xl mx-auto px-margin-mobile md:px-margin-desktop py-24 flex flex-col gap-12" id="projects">
      <div class="flex flex-col md:flex-row md:items-end justify-between gap-8">
        <div class="flex flex-col gap-3">
          <div class="flex items-center gap-2 text-primary font-code-sm text-xs uppercase tracking-widest">
            <span class="material-symbols-outlined text-[18px]">verified_user</span>
            <span>SECURE CODE & QA EVIDENCE</span>
          </div>
          <h2 class="font-headline-lg text-3xl md:text-4xl text-on-surface font-bold tracking-tight">${escapeHtml(uiData.projects.title)}</h2>
          <p class="font-code-sm text-code-sm text-text-muted max-w-2xl">${escapeHtml(uiData.projects.subtitle)}</p>
        </div>

        <!-- Filter Tab Buttons -->
        <div class="flex flex-wrap bg-surface-container-low p-1.5 rounded-xl w-fit shadow-inner border border-white/5" id="project-filters">
          <button data-filter="all" class="project-filter-btn px-5 py-2 rounded-lg bg-surface-container-highest text-primary font-label-caps text-label-caps shadow-sm transition-all font-bold">${escapeHtml(f.all)}</button>
          <button data-filter="security" class="project-filter-btn px-5 py-2 rounded-lg text-on-surface-variant hover:text-on-surface font-label-caps text-label-caps transition-colors">${escapeHtml(f.security)}</button>
          <button data-filter="backend" class="project-filter-btn px-5 py-2 rounded-lg text-on-surface-variant hover:text-on-surface font-label-caps text-label-caps transition-colors">${escapeHtml(f.backend)}</button>
          <button data-filter="devops" class="project-filter-btn px-5 py-2 rounded-lg text-on-surface-variant hover:text-on-surface font-label-caps text-label-caps transition-colors">${escapeHtml(f.devops)}</button>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-bento-gap" id="projects-grid">
        ${renderProjectCards(projectsData, 'all', uiData)}
      </div>
    </section>
  `;
}

export function renderProjectCards(projectsData, activeFilter = 'all', uiData) {
  const filter = String(activeFilter || 'all').toLowerCase();
  const filtered = filter === 'all'
    ? projectsData
    : projectsData.filter((p) => (p.type || '').toLowerCase() === filter);

  if (filtered.length === 0) {
    return `<div class="col-span-full py-12 text-center font-code-sm text-text-muted">${escapeHtml(uiData.projects.noProjects)}</div>`;
  }

  return filtered.map((project) => renderStandardProjectCard(project, uiData)).join('');
}

function renderStandardProjectCard(project, uiData) {
  const highlightsHtml = (project.highlights || []).map((h) => `
    <div class="flex items-start gap-2">
      <span class="text-primary mt-0.5 font-bold">›</span>
      <span>${escapeHtml(h)}</span>
    </div>
  `).join('');

  const tagsHtml = (project.tags || []).map((t) => `
    <span class="bg-surface-container text-on-surface-variant font-code-sm text-code-sm px-2.5 py-1 rounded border border-white/5">${escapeHtml(t)}</span>
  `).join('');

  const isSecurity = project.type === 'security';
  const isDevops = project.type === 'devops';
  const dotClass = isSecurity
    ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]'
    : isDevops
      ? 'bg-secondary shadow-[0_0_10px_rgba(208,188,255,0.8)]'
      : 'bg-primary shadow-[0_0_10px_rgba(78,222,163,0.8)]';

  const badgeClass = isSecurity
    ? 'text-emerald-400 border border-emerald-500/20'
    : isDevops
      ? 'text-secondary border border-secondary/20'
      : 'text-primary border border-primary/20';

  const coverHtml = project.cover
    ? `<img src="${resolveAsset(project.cover)}" alt="${escapeHtml(project.title)}" loading="lazy" decoding="async"
            class="w-full h-44 object-cover rounded-xl border border-white/5 bg-surface-container-low" />`
    : '';

  const hasLinks = Boolean(project.repoUrl || project.docUrl);
  const footerHtml = hasLinks
    ? `<div class="flex items-center gap-4 mt-auto pt-6 border-t border-white/5">
        ${project.repoUrl ? `
          <a href="${escapeHtml(project.repoUrl)}" target="_blank" rel="noopener noreferrer" class="bg-surface-container-high text-primary font-label-caps text-label-caps px-5 py-2.5 rounded-lg hover:bg-surface-container-highest hover:text-emerald-400 transition-colors flex items-center gap-2 font-bold border border-primary/20">
            <span class="material-symbols-outlined text-[18px]">code</span>
            ${escapeHtml(uiData.projects.viewRepo)}
          </a>
        ` : ''}
        ${project.docUrl ? `
          <a href="${escapeHtml(project.docUrl)}" target="_blank" rel="noopener noreferrer" class="text-on-surface-variant font-label-caps text-label-caps px-4 py-2.5 hover:text-on-surface transition-colors flex items-center gap-2">
            <span class="material-symbols-outlined text-[18px]">menu_book</span>
            ${escapeHtml(uiData.projects.doc)}
          </a>
        ` : ''}
      </div>`
    : '';

  return `
    <div class="bg-surface-card border border-white/5 rounded-2xl p-8 flex flex-col gap-6 shadow-xl relative group hover:shadow-[0_0_30px_rgba(78,222,163,0.15)] hover:border-primary/30 transition-all">
      ${project.cover ? '' : `
      <div class="absolute top-0 right-0 p-8 opacity-10 group-hover:opacity-20 transition-opacity pointer-events-none">
        <span class="material-symbols-outlined text-[64px] text-primary">${project.icon || 'dns'}</span>
      </div>`}

      ${coverHtml}

      <div class="flex items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="w-3 h-3 rounded-full ${dotClass}"></div>
          <h3 class="font-headline-lg-mobile text-2xl text-on-surface font-bold">${escapeHtml(project.title)}</h3>
        </div>
        <span class="font-code-sm text-[10px] uppercase tracking-wider px-2.5 py-1 rounded bg-surface-container-highest ${badgeClass} font-bold shrink-0">
          ${escapeHtml(project.category)}
        </span>
      </div>

      <p class="font-body-md text-body-md text-text-muted mt-1 leading-relaxed">
        ${escapeHtml(project.description)}
      </p>

      <div class="bg-surface-main p-4 rounded-xl flex flex-col gap-3 font-code-sm text-code-sm text-on-surface-variant mt-2 border border-white/5">
        ${highlightsHtml}
      </div>

      <div class="flex flex-wrap gap-2 mt-2">
        ${tagsHtml}
      </div>

      ${footerHtml}
    </div>
  `;
}
