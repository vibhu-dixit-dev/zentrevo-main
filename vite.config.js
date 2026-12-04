import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import fs from 'fs'
import path from 'path'
import { pathToFileURL } from 'url'

// Custom Vite plugin to handle all /api/* routes locally during 'npm run dev'
function localApiPlugin() {
  return {
    name: 'local-api-handler',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const urlPath = req.url ? req.url.split('?')[0] : '';
        if (urlPath.startsWith('/api/')) {
          const relativeRoute = urlPath.replace(/^\/api\//, '').replace(/\/$/, '');
          const candidates = [
            path.resolve(process.cwd(), 'api', `${relativeRoute}.js`),
            path.resolve(process.cwd(), 'api', relativeRoute, 'index.js')
          ];

          // Support Vercel-style dynamic folders: /api/newsletter/broadcast -> api/newsletter/[action].js
          const parts = relativeRoute.split('/').filter(Boolean);
          if (parts.length >= 2) {
            const parentDir = path.resolve(process.cwd(), 'api', ...parts.slice(0, -1));
            if (fs.existsSync(parentDir)) {
              try {
                const dynamicFile = fs
                  .readdirSync(parentDir)
                  .find((f) => /^\[.+\]\.js$/.test(f));
                if (dynamicFile) {
                  candidates.push(path.join(parentDir, dynamicFile));
                }
              } catch {}
            }
          }

          let targetFile = null;
          for (const cand of candidates) {
            if (fs.existsSync(cand)) {
              targetFile = cand;
              break;
            }
          }

          if (targetFile) {
            let body = '';
            req.on('data', chunk => {
              body += chunk;
            });
            req.on('end', async () => {
              try {
                const rawUrl = String(req.url || '');
                const query = {};
                const qIndex = rawUrl.indexOf('?');
                if (qIndex >= 0) {
                  const params = new URLSearchParams(rawUrl.slice(qIndex + 1));
                  params.forEach((value, key) => {
                    query[key] = value;
                  });
                }
                // Expose dynamic path segment as query.action for [action].js handlers
                if (parts.length >= 2 && !query.action) {
                  query.action = parts[parts.length - 1];
                }
                req.query = query;
                req.body = body ? JSON.parse(body) : {};
                const fileUrl = pathToFileURL(targetFile).href + `?t=${Date.now()}`;
                const mod = await import(fileUrl);
                const handler = mod.default || mod;

                const wrappedRes = {
                  statusCode: 200,
                  setHeader(k, v) {
                    res.setHeader(k, v);
                    return this;
                  },
                  status(code) {
                    this.statusCode = code;
                    res.statusCode = code;
                    return this;
                  },
                  send(payload) {
                    res.statusCode = this.statusCode || 200;
                    if (!res.getHeader('Content-Type')) {
                      res.setHeader('Content-Type', 'text/html; charset=utf-8');
                    }
                    res.end(typeof payload === 'string' ? payload : JSON.stringify(payload));
                    return this;
                  },
                  json(data) {
                    res.statusCode = this.statusCode || 200;
                    res.setHeader('Content-Type', 'application/json');
                    res.end(JSON.stringify(data));
                    return this;
                  }
                };

                await handler(req, wrappedRes);
              } catch (err) {
                console.error('Local API Handler Error:', err);
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: false, message: err.message }));
              }
            });
            return;
          }
        }
        next();
      });
    }
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Load environment variables into process.env for local development
  const env = loadEnv(mode, process.cwd(), '');
  Object.assign(process.env, env);

  return {
    plugins: [
      react(),
      tailwindcss(),
      localApiPlugin()
    ],
    build: {
      sourcemap: true,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-supabase',
                test: /node_modules[\\/]@supabase/
              },
              {
                name: 'vendor-react',
                test: /node_modules[\\/](react|react-dom|scheduler)/
              },
              {
                name: 'i18n-bundle',
                test: /src[\\/]i18n[\\/]translations\.js/
              }
            ]
          }
        }
      }
    },
  };
});
