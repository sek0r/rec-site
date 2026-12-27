// Повторный заход: картинки и шрифты — сразу из памяти браузера, свежая копия догружается следом (замена файла видна со второго открытия).
// Видео: начало — из памяти, если его туда положил Base.astro, остальное из сети. Страницы идут мимо: они всегда свежие.
// shortcut: старые файлы из памяти не убираем; понадобится — сменить имя CACHE и удалить прежнее.
const CACHE = 'rec-1';
addEventListener('install', (e) => {
  skipWaiting();
  e.addRoutes?.({ condition: { requestMode: 'navigate' }, source: 'network' }).catch(() => {}); // переход не ждёт запуска этого файла
});
/** Браузер просит видео кусками и на короткий ответ сам приходит за следующим. Ответ сети пересобираем: Chrome обрывает видео,
 * если часть кусков собрана здесь, а часть пришла прямо из сети. */
const net = async (request) => { const r = await fetch(request); return new Response(r.body, { status: r.status, headers: r.headers }); };
async function film(request) {
  const [, from, to] = /bytes=(\d+)-(\d*)/.exec(request.headers.get('range') ?? '') ?? [];
  const start = from && await caches.open(CACHE).then((c) => c.match(request.url)).catch(() => {});
  if (!start) return net(request);
  const blob = await start.blob();
  if (+from >= blob.size) return net(request);
  const end = Math.min(to ? +to + 1 : blob.size, blob.size);
  return new Response(blob.slice(+from, end), { status: 206, headers: { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Length': end - from, 'Content-Range': `bytes ${from}-${end - 1}/${start.headers.get('X-Size')}` } });
}
addEventListener('fetch', (e) => {
  const { request } = e;
  if (!['image', 'font', 'video'].includes(request.destination) || !request.url.startsWith(registration.scope)) return;
  if (request.destination === 'video') return navigator.userAgentData && e.respondWith(film(request)); // Safari и Firefox берут видео сами
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const old = await cache.match(request);
    if (old && request.url.includes('/rec-site/_astro/')) return old; // имя меняется вместе с содержимым
    const fresh = fetch(request).then(async (res) => { if (res.ok) await cache.put(request, res.clone()).catch(() => {}); return res; }); // память заполнена — показываем без сохранения
    if (!old) return fresh;
    e.waitUntil(fresh.catch(() => {}));
    return old;
  }));
});
