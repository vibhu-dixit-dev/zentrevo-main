/**
 * Flat dispatcher for /api/newsletter?action=...
 * Vite + Vercel reliably deploys root-level api/*.js; nested folders often fall through to SPA HTML.
 */
import subscribe from '../server/newsletter/subscribe.js';
import unsubscribe from '../server/newsletter/unsubscribe.js';
import settings from '../server/newsletter/settings.js';
import broadcast from '../server/newsletter/broadcast.js';
import cron from '../server/newsletter/cron.js';
import subscribers from '../server/newsletter/subscribers.js';

const routes = {
  subscribe,
  unsubscribe,
  settings,
  broadcast,
  cron,
  subscribers
};

function resolveAction(req) {
  const fromQuery = req.query?.action;
  if (typeof fromQuery === 'string' && fromQuery) return fromQuery.toLowerCase();
  if (Array.isArray(fromQuery) && fromQuery[0]) return String(fromQuery[0]).toLowerCase();

  const path = String(req.url || '').split('?')[0];
  const match = path.match(/\/newsletter(?:-([a-z-]+)|\/([a-z-]+))\/?$/i);
  if (match) return (match[1] || match[2] || '').toLowerCase();
  return '';
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const action = resolveAction(req);
  const route = routes[action];

  if (!route) {
    return res.status(404).json({
      success: false,
      message: 'Unknown newsletter action. Use /api/newsletter-broadcast, /api/newsletter-settings, etc.'
    });
  }

  return route(req, res);
}
