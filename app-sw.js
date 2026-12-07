/**
 * 成长手账 - Service Worker
 * v999 - 强制清除所有旧缓存
 */

const CACHE_VERSION = 'v999';
const CACHE_NAME = 'growth-journal-' + CACHE_VERSION;

// 安装时跳过等待，立即激活
self.addEventListener('install', (event) => {
  console.log('[SW v999] Install');
  self.skipWaiting();
});

// 激活时清除所有旧缓存（不管名字），立即接管
self.addEventListener('activate', (event) => {
  console.log('[SW v999] Activate - clearing ALL old caches');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          console.log('[SW] Deleting cache:', name);
          return caches.delete(name);  // 删光所有！不管是不是我们的
        })
      );
    }).then(() => {
      self.clients.claim();  // 立即接管所有页面
      console.log('[SW v999] Ready! All old caches purged.');
    })
  );
});

// fetch - 网络优先，失败才用当前缓存
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        // 网络成功 → 更新缓存
        const responseClone = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseClone);
        });
        return networkResponse;
      })
      .catch(() => {
        // 网络失败 → 用缓存
        return caches.match(event.request).then((r) => r);
      })
  );
});
