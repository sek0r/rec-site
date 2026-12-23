// Повторный заход: картинки и шрифты — сразу из памяти браузера, свежая копия догружается следом (замена файла видна со второго открытия).
// Страницы и видео идут мимо: страницы всегда свежие. shortcut: старые файлы из памяти не убираем; понадобится — сменить имя CACHE и удалить прежнее.
const CACHE = 'rec-1';
addEventListener('install', (e) => {
  skipWaiting();
  e.addRoutes?.({ condition: { requestMode: 'navigate' }, source: 'network' }).catch(() => {}); // переход не ждёт запуска этого файла
});
addEventListener('fetch', (e) => {
  const { request } = e;
  if (!['image', 'font'].includes(request.destination) || !request.url.startsWith(registration.scope)) return;
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const old = await cache.match(request);
    if (old && request.url.includes('/rec-site/_astro/')) return old; // имя меняется вместе с содержимым
    const fresh = fetch(request).then(async (res) => { if (res.ok) await cache.put(request, res.clone()).catch(() => {}); return res; }); // память заполнена — показываем без сохранения
    if (!old) return fresh;
    e.waitUntil(fresh.catch(() => {}));
    return old;
  }));
});
