// 番茄钟 PWA Service Worker
// 缓存策略：安装时预缓存核心文件，运行时 Cache First

const CACHE_NAME = 'pomodoro-v1';
const PRE_CACHE = [
  './pomodoro.html',
  './manifest.json'
];

// ── 安装：预缓存核心文件 ──
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRE_CACHE))
      .then(() => self.skipWaiting())
  );
});

// ── 激活：清理旧缓存 ──
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// ── 请求：Cache First 策略 ──
self.addEventListener('fetch', (event) => {
  // 跳过非 GET 请求和 chrome-extension 等
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      // 命中缓存直接返回
      if (cached) return cached;

      // 未命中则请求网络，同时写入缓存
      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200) return response;
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, clone);
        });
        return response;
      }).catch(() => {
        // 网络失败且无缓存时，返回一个简单离线提示
        if (event.request.destination === 'document') {
          return new Response(
            '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>番茄钟 - 离线</title><style>body{font-family:-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#faf9f7;color:#2d2d2d;text-align:center;flex-direction:column;}h1{font-size:48px}button{margin-top:20px;padding:12px 24px;border:none;border-radius:12px;background:#e65c4b;color:#fff;font-size:16px;cursor:pointer;}</style></head><body><h1>🍅</h1><p>当前离线，请连接网络后重试</p><button onclick="location.reload()">重试</button></body></html>',
            { status: 200, headers: { 'Content-Type': 'text/html' } }
          );
        }
      });
    })
  );
});
