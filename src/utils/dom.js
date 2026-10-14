// dom.js — Utilidades compartidas de renderizado seguro y resolución de assets.
// Mantener estas funciones centralizadas evita duplicar lógica de escape XSS
// entre proyectos, posts y cualquier otro componente que reciba datos externos.

/**
 * Escapa caracteres peligrosos de HTML. Toda cadena proveniente de los JSON
 * de datos debe pasar por aquí antes de interpolarse en una plantilla.
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Deshace el escape mínimo aplicado a URLs (necesario al reconstruir hrefs
 * luego de escapar la cadena completa).
 */
function unescapeUrl(value) {
  return String(value ?? '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/**
 * Valida y normaliza una URL para usarse en `href`/`src`.
 * Bloquea esquemas peligrosos como `javascript:`.
 */
export function safeUrl(value) {
  const url = unescapeUrl(value).trim();
  if (!url) return '';
  if (/^(https?:|mailto:|tel:)/i.test(url)) return url;
  if (url.startsWith('#') || url.startsWith('/') || url.startsWith('./') || url.startsWith('../')) return url;
  // Rutas relativas simples (ej: "evidence/posts/algo/01.png")
  if (/^[\w.\-/]+$/.test(url)) return url;
  return '#';
}

/**
 * Resuelve una ruta de asset relativa al documento actual, de modo que
 * funcione tanto en local (`/`) como en GitHub Pages (`/portfolio/`).
 * Las URLs absolutas y data/blob URIs se devuelven sin cambios.
 *
 * Convención: las imágenes viven en `public/evidence/...` y los JSON las
 * referencian como `"evidence/posts/<slug>/<archivo>.png"` (sin slash inicial).
 */
export function resolveAsset(path) {
  if (!path) return '';
  const p = String(path).trim();
  if (/^(https?:|data:|blob:)/i.test(p) || p.startsWith('/') || p.startsWith('#')) return p;
  const base = typeof document !== 'undefined' && document.baseURI ? document.baseURI : './';
  try {
    return new URL(p, base).href;
  } catch {
    return p;
  }
}
