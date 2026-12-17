/* Ascenda no iPhone: guarda o app no aparelho para abrir sem internet. */
const VERSAO = 'ascenda-44dfdeab15';
const ARQUIVOS = ["./", "apple-touch-icon.png", "bricolage-grotesque-600.woff2", "bricolage-grotesque-800.woff2", "figtree-400.woff2", "figtree-500.woff2", "figtree-600.woff2", "figtree-700.woff2", "icon-192.png", "icon-512.png", "manifest.webmanifest", "privacidade.html", "suporte.html", "volta.html"];

self.addEventListener('install', ev => {
  ev.waitUntil((async () => {
    const c = await caches.open(VERSAO);
    await c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' })));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', ev => {
  ev.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSAO) await caches.delete(k);
    await self.clients.claim();
  })());
});

// a página: busca a versão nova na internet (até 4 segundos) e, sem internet, abre a guardada
async function pagina(req) {
  const c = await caches.open(VERSAO);
  const rede = fetch(req, { cache: 'no-store' }).then(r => {
    if (r && r.ok) c.put('./', r.clone());
    return r;
  });
  const guardada = await c.match('./');
  if (!guardada) return rede;
  const espera = new Promise(ok => setTimeout(() => ok(null), 4000));
  try {
    const r = await Promise.race([rede, espera]);
    if (r && r.ok) return r;
  } catch (e) {}
  rede.catch(() => {});
  return guardada;
}

// fontes, ícones e o resto: do aparelho primeiro
async function arquivo(req) {
  const c = await caches.open(VERSAO);
  const achou = await c.match(req, { ignoreSearch: true });
  if (achou) return achou;
  const r = await fetch(req);
  if (r && r.ok && r.type === 'basic') c.put(req, r.clone());
  return r;
}

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // Supabase e o resto da internet passam direto
  const raiz = new URL('./', location.href).pathname;
  const ehPagina = req.mode === 'navigate' || url.pathname === raiz || url.pathname === raiz + 'index.html';
  ev.respondWith(ehPagina ? pagina(req) : arquivo(req));
});
