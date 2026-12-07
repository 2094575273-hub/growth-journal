/**
 * 成长手账 - Service Worker
 * 提供离线缓存能力
 */

const CACHE_NAME = 'growth-journal-v2';
const STATIC_CACHE = 'static-v2';

// 需要缓存的静态资源
const STATIC_ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/storage.js',
  './js/app.js',
  './js/diary.js',
  './js/habits.js',
  './js/growth.js',
  './manifest.json',
  './icons/icon-72-v2.png',
  './icons/icon-96-v2.png',
  './icons/icon-128-v2.png',
  './icons/icon-144-v2.png',
  './icons/icon-152-v2.png',
  './icons/icon-180-v2.png',
  './icons/icon-192-v2.png',
  './icons/icon-384-v2.png',
  './icons/icon-512-v2.png'
];

// 安装事件 - 预缓存静态资源
self.addEventListener('install', (event) => {
  console.log('[ServiceWorker] Install');
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then((cache) => {
        console.log('[ServiceWorker] Pre-caching offline page');
        return cache.addAll(STATIC_ASSETS).catch(err => {
          console.warn('[ServiceWorker] Some assets failed to cache:', err);
          // 即使部分资源缓存失败也继续安装
          return Promise.resolve();
        });
      })
      .then(() => self.skipWaiting())
  );
});

// 激活事件 - 清理旧缓存
self.addEventListener('activate', (event) => {
  console.log('[ServiceWorker] Activate');
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== CACHE_NAME && cacheName !== STATIC_CACHE) {
              console.log('[ServiceWorker] Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => self.clients.claim())
  );
});

// fetch事件 - 网络请求拦截
self.addEventListener('fetch', (event) => {
  // 只处理GET请求
  if (event.request.method !== 'GET') return;
  
  // 忽略跨域请求（如CDN、Google Fonts等）
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  
  event.respondWith(
    caches.match(event.request)
      .then((cachedResponse) => {
        if (cachedResponse) {
          // 缓存命中，返回缓存
          return cachedResponse;
        }
        
        // 缓存未命中，发起网络请求
        return fetch(event.request)
          .then((response) => {
            // 检查是否为有效响应
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }
            
            // 克隆响应（响应体只能读取一次）
            const responseToCache = response.clone();
            
            // 将新资源加入缓存
            caches.open(CACHE_NAME)
              .then((cache) => {
                cache.put(event.request, responseToCache);
              });
            
            return response;
          })
          .catch(() => {
            // 网络请求失败，尝试返回缓存的index.html作为离线页面
            if (event.request.mode === 'navigate') {
              return caches.match('./index.html');
            }
          });
      })
  );
});

// 消息事件 - 强制更新
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
