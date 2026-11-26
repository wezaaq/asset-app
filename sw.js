'use strict';
// 투자관리 앱 시작 페이지 — service worker v1.1 (2026-11-26 · 아이콘 icons/v2)
// 이 페이지 자기 파일만 폰에 저장해 두고(먼저 저장본으로 열고 · 뒤에서 새로 받아 둠),
// 다른 주소(웹앱 · Google)로 가는 요청은 건드리지 않는다.

const CACHE = 'asset-app-v1.1';
const FILES = ['./', 'index.html', 'app.js', 'manifest.webmanifest',
  'icons/v2/icon-192.png', 'icons/v2/icon-512.png', 'icons/v2/maskable-192.png', 'icons/v2/maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('asset-app-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const scopePath = new URL(self.registration.scope).pathname;
  if (url.origin !== self.location.origin || !url.pathname.startsWith(scopePath)) return;

  const nav = req.mode === 'navigate';
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(nav ? url.origin + url.pathname : req, { ignoreSearch: nav });
    const network = fetch(req).then(res => {
      if (res && res.ok && res.type === 'basic') cache.put(nav ? url.origin + url.pathname : req, res.clone());
      return res;
    }).catch(() => null);
    if (cached) { e.waitUntil(network); return cached; }
    const res = await network;
    if (res) return res;
    if (nav) { const fallback = await cache.match('./'); if (fallback) return fallback; }
    return Response.error();
  })());
});
