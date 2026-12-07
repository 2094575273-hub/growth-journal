/**
 * 成长手账 - Service Worker
 * v1000 - 支持通知 + 清理所有旧缓存
 */

const CACHE_VERSION = 'v1000';
const CACHE_NAME = 'growth-journal-' + CACHE_VERSION;

// 安装
self.addEventListener('install', (event) => {
  console.log('[SW v1000] Install');
  self.skipWaiting();
});

// 激活 - 清除所有旧缓存
self.addEventListener('activate', (event) => {
  console.log('[SW v1000] Activate - clearing ALL old caches');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          console.log('[SW] Deleting:', name);
          return caches.delete(name);
        })
      );
    }).then(() => {
      self.clients.claim();
      console.log('[SW v1000] Ready!');
    })
  );
});

// fetch - 网络优先
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});

// 通知点击 → 打开/聚焦应用
self.addEventListener('notificationclick', (event) => {
  console.log('[SW] Notification clicked');
  event.notification.close();

  // 跳转到首页或指定 URL
  const url = event.notification.data?.url || self.location.origin + '/growth-journal/';
  
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        // 如果已有打开的窗口，聚焦它
        for (const client of clients) {
          if ('focus' in client) {
            client.focus();
            if ('navigate' in client) client.navigate(url);
            return;
          }
        }
        // 否则新开一个窗口
        if (self.clients.openWindow) {
          return self.clients.openWindow(url);
        }
      })
  );
});

// 通知关闭（可选）
self.addEventListener('notificationclose', (event) => {
  console.log('[SW] Notification closed');
});
