import React from 'react';
import {
  INLINE_TOKEN_RE,
  normalizeHref,
  formatInlineContentHtml,
  insertKeywordLink,
  escapeHtml
} from './inlineContentCore.js';

export {
  normalizeHref,
  formatInlineContentHtml,
  insertKeywordLink,
  escapeHtml
};

function getInternalPath(href) {
  if (!href) return null;
  if (href.startsWith('/') || href.startsWith('#')) return href;
  try {
    const url = new URL(href, typeof window !== 'undefined' ? window.location.origin : 'https://www.zentrevo.in');
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const isSameHost =
      (origin && url.origin === origin) ||
      /(?:^|\.)zentrevo\.in$/i.test(url.hostname);
    if (!isSameHost) return null;
    return `${url.pathname}${url.search}${url.hash}` || '/';
  } catch {
    return null;
  }
}

/**
 * Render plain paragraph text with optional markdown-style links and bold:
 *   [keyword](https://example.com)  and  **bold**
 * Links open in the same tab. Internal paths use onNavigate when provided.
 */
export function renderInlineContent(text, { linkClassName = '', onNavigate } = {}) {
  if (text == null || text === '') return null;
  const parts = String(text).split(INLINE_TOKEN_RE);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return React.createElement(
        'strong',
        { key: i, className: 'font-semibold text-inherit' },
        part.slice(2, -2)
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const href = normalizeHref(linkMatch[2]);
      if (!href) return linkMatch[1];
      const internalPath = getInternalPath(href);
      return React.createElement(
        'a',
        {
          key: i,
          href: internalPath || href,
          className:
            linkClassName ||
            'underline underline-offset-2 decoration-amber-500/70 text-amber-800 hover:text-amber-950 font-semibold',
          onClick: (e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
            if (internalPath && typeof onNavigate === 'function') {
              e.preventDefault();
              onNavigate(internalPath);
            }
          }
        },
        linkMatch[1]
      );
    }
    return part;
  });
}
