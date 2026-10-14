import { escapeHtml } from '../utils/dom.js';

const BADGE_TONES = {
  primary: 'bg-primary/10 text-primary border-primary/20',
  secondary: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  surface: 'bg-surface-container-high text-on-surface-variant border-outline-variant/30'
};

const ACCENT_TONES = {
  primary: 'text-primary',
  secondary: 'text-emerald-400',
  surface: 'text-on-surface',
  muted: 'text-text-muted'
};

export function renderHero(profileData, uiData) {
  const hero = uiData.hero;

  const badgesHtml = (hero.badges || []).map((badge) => `
    <span class="${BADGE_TONES[badge.tone] || BADGE_TONES.surface} px-3 py-1 rounded-md font-code-sm text-[11px] tracking-wide flex items-center gap-1.5 font-bold">
      <span class="material-symbols-outlined text-[14px]">${badge.icon}</span>
      ${escapeHtml(badge.label)}
    </span>
  `).join('');

  const cardRowsHtml = (hero.card || []).map((row) => `
    <div class="flex items-center justify-between py-1 border-b border-white/5 last:border-b-0">
      <span class="text-text-muted">${escapeHtml(row.label)}:</span>
      <span class="${ACCENT_TONES[row.accent] || ACCENT_TONES.surface} font-bold text-right">${escapeHtml(row.value)}</span>
    </div>
  `).join('');

  return `
    <section class="relative w-full max-w-7xl mx-auto px-margin-mobile md:px-margin-desktop py-24 md:py-32 flex flex-col lg:flex-row items-center gap-12 lg:gap-16 justify-between overflow-hidden">
      <div class="absolute -top-32 -left-32 w-96 h-96 bg-primary/10 rounded-full blur-[120px] pointer-events-none"></div>
      <div class="absolute top-1/2 -right-32 w-96 h-96 bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none"></div>

      <div class="flex flex-col items-start gap-6 z-10 w-full lg:w-[60%]">
        <div class="flex items-center gap-3 bg-surface-container-highest px-4 py-2 rounded-full shadow-sm border border-emerald-500/20">
          <span class="relative flex h-2.5 w-2.5">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
            <span class="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary"></span>
          </span>
          <span class="font-code-sm text-code-sm text-primary tracking-widest uppercase">${escapeHtml(profileData.systemStatus)}</span>
        </div>

        <h1 class="font-headline-xl text-3xl md:text-5xl text-on-surface font-bold leading-tight">
          ${escapeHtml(profileData.name)} <br>
          <span class="text-text-muted text-[0.6em] md:text-[0.62em] font-normal tracking-normal block mt-3 leading-snug">
            <span class="text-primary font-bold">${escapeHtml(profileData.role)}</span>
          </span>
        </h1>

        <div class="flex flex-wrap items-center gap-2">
          ${badgesHtml}
        </div>

        <p class="font-body-md text-body-md text-on-surface-variant max-w-2xl text-base md:text-lg leading-relaxed">
          ${escapeHtml(profileData.bio)}
        </p>

        <div class="flex flex-wrap items-center gap-4 mt-4">
          <a href="#blog" class="bg-primary text-on-primary font-label-caps text-label-caps px-8 py-4 rounded-lg shadow-[0_0_20px_rgba(78,222,163,0.3)] hover:shadow-[0_0_30px_rgba(78,222,163,0.5)] transition-all flex items-center gap-2 font-bold">
            ${escapeHtml(hero.exploreBlog)}
            <span class="material-symbols-outlined text-[18px]">photo_library</span>
          </a>

          <a href="#projects" class="bg-surface-container-high border border-outline-variant/30 text-on-surface font-label-caps text-label-caps px-8 py-4 rounded-lg hover:bg-surface-container-highest hover:border-primary/40 transition-all flex items-center gap-2">
            ${escapeHtml(hero.exploreProjects)}
            <span class="material-symbols-outlined text-[18px]">arrow_forward</span>
          </a>

          <a href="#contact" class="text-on-surface-variant font-label-caps text-label-caps px-4 py-4 hover:text-primary transition-all flex items-center gap-2">
            ${escapeHtml(hero.initiateConnection)}
            <span class="material-symbols-outlined text-[18px]">lock</span>
          </a>
        </div>
      </div>

      <!-- Hero Visual Accent — Profile Status Card -->
      <div class="w-full lg:w-[40%] flex justify-center z-10">
        <div class="relative w-full max-w-md group">
          <div class="absolute inset-0 bg-gradient-to-tr from-primary/20 via-emerald-500/10 to-primary/5 rounded-3xl blur-2xl group-hover:blur-3xl transition-all duration-700"></div>
          <div class="relative z-10 w-full rounded-3xl bg-surface-card/80 border border-white/10 backdrop-blur-xl p-6 md:p-8 flex flex-col justify-between shadow-2xl group-hover:scale-[1.01] transition-transform duration-500">

            <div class="flex items-center justify-between border-b border-white/10 pb-4 mb-4">
              <div class="flex items-center gap-2">
                <span class="w-3 h-3 rounded-full bg-[#ff5f57]"></span>
                <span class="w-3 h-3 rounded-full bg-[#ffbd2e]"></span>
                <span class="w-3 h-3 rounded-full bg-[#28c840]"></span>
              </div>
              <span class="font-code-sm text-code-sm text-primary font-bold tracking-wider">${escapeHtml(hero.sysinfoCmd)}</span>
            </div>

            <div class="space-y-3 font-code-sm text-xs md:text-sm text-on-surface-variant">
              <div class="flex items-center justify-between py-1 border-b border-white/5">
                <span class="text-text-muted">LOCATION:</span>
                <span class="text-on-surface font-bold text-right">${escapeHtml(profileData.location)}</span>
              </div>
              ${cardRowsHtml}
            </div>

            <div class="pt-4 mt-4 border-t border-white/10 flex items-center justify-between font-code-sm text-[11px]">
              <span class="text-text-muted flex items-center gap-1.5">
                <span class="material-symbols-outlined text-[14px] text-primary">verified</span>
                ${escapeHtml(hero.statusOperational)}
              </span>
              <span class="text-primary font-mono font-bold">${escapeHtml(hero.health)}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  `;
}
