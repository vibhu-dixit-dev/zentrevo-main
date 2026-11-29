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

/**
 * Render plain paragraph text with optional markdown-style links and bold:
 *   [keyword](https://example.com)  and  **bold**
 */
export function renderInlineContent(text, { linkClassName = '' } = {}) {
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
      return React.createElement(
        'a',
        {
          key: i,
          href,
          target: '_blank',
          rel: 'noopener noreferrer',
          className:
            linkClassName ||
            'underline underline-offset-2 decoration-amber-500/70 text-amber-800 hover:text-amber-950 font-semibold'
        },
        linkMatch[1]
      );
    }
    return part;
  });
}
