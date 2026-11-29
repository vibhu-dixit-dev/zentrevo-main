/**
 * Normalize a URL for href use. Prepends https:// when protocol is missing.
 */
export function normalizeHref(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (/^(https?:|mailto:|tel:|\/|#)/i.test(raw)) return raw;
  return `https://${raw}`;
}

/**
 * Escape text for safe HTML insertion (SSR / string templates).
 */
export function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const INLINE_TOKEN_RE = /(\*\*[^*]+?\*\*|\[[^\]]+?\]\([^)]+?\))/g;

/**
 * Convert markdown-style inline links/bold into escaped HTML (for SSR).
 */
export function formatInlineContentHtml(text) {
  if (text == null || text === '') return '';
  const parts = String(text).split(INLINE_TOKEN_RE);
  return parts
    .map((part) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return `<strong>${escapeHtml(part.slice(2, -2))}</strong>`;
      }
      const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        const href = normalizeHref(linkMatch[2]);
        if (!href) return escapeHtml(linkMatch[1]);
        return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" style="color:#92400e;font-weight:600;text-decoration:underline;">${escapeHtml(linkMatch[1])}</a>`;
      }
      return escapeHtml(part);
    })
    .join('');
}

/**
 * Wrap a keyword (or selected range) in markdown link syntax inside a string.
 * If selectionStart/End are provided and valid, wraps that range; otherwise
 * replaces the first exact occurrence of `keyword`.
 */
export function insertKeywordLink(text, { keyword, url, selectionStart, selectionEnd } = {}) {
  const source = String(text || '');
  const href = normalizeHref(url);
  const label = String(keyword || '').trim();
  if (!href || !label) return source;

  const markdown = `[${label}](${href})`;
  const start = typeof selectionStart === 'number' ? selectionStart : -1;
  const end = typeof selectionEnd === 'number' ? selectionEnd : -1;

  if (start >= 0 && end > start) {
    const selected = source.slice(start, end);
    if (selected === label || selected.trim() === label) {
      return `${source.slice(0, start)}${markdown}${source.slice(end)}`;
    }
  }

  const idx = source.indexOf(label);
  if (idx === -1) {
    const spacer = source && !/\s$/.test(source) ? ' ' : '';
    return `${source}${spacer}${markdown}`;
  }
  return `${source.slice(0, idx)}${markdown}${source.slice(idx + label.length)}`;
}
