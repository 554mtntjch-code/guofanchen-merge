/* 星尘合成离线缓存 r19：只管 /play/（scope 由注册处限定为 ./），不罩合集首页。
   HTML/导航 network-first（老用户及时拿到新版），静态资源 cache-first 后台更新 */
var CACHE = "xingchen-merge-v19";
var ASSETS = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png"];
var SCOPE_PATH = new URL("./", self.location.href).pathname; /* 部署在 /play/ 时为 "/play/" */
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function isHtmlRequest(req, url) {
  return req.mode === "navigate" || req.destination === "document" ||
    url.pathname.endsWith("/") || url.pathname.endsWith(".html");
}
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  var url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return; // 排行榜接口走网络
  if (url.pathname.indexOf(SCOPE_PATH) !== 0) return; // 只处理 /play/ 内请求，合集首页等不碰
  if (isHtmlRequest(e.request, url)) {
    // network-first：先拿最新 HTML 并更新缓存，断网才回缓存
    e.respondWith(fetch(e.request).then(function (res) {
      if (res && res.ok) {
        var cp = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, cp); });
      }
      return res;
    }).catch(function () {
      return caches.match(e.request).then(function (hit) {
        return hit || caches.match("./index.html");
      });
    }));
    return;
  }
  // 静态资源 cache-first，联网时后台更新
  e.respondWith(caches.match(e.request).then(function (hit) {
    var net = fetch(e.request).then(function (res) {
      if (res && res.ok) { var cp = res.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, cp); }); }
      return res;
    }).catch(function () { return hit; });
    return hit || net;
  }));
});
