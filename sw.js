/* دار أُسوة للعلوم الشرعية — قسم المبتدئات */
var CACHE = "dar-uswa-v16-20261222q";
var SHELL = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "assets/logo-dar-uswa.webp",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/icon-maskable-512.png",
  "assets/apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  /* ملفات PDF والصوتيات تذهب للشبكة مباشرة دون اعتراض:
     اعتراض تنقّل PDF كان يسبب صفحة بيضاء في عارض الهاتف،
     والصوتيات تُبث بطلبات نطاق (Range) */
  if (/\.pdf$/i.test(url.pathname)) return;
  if (/\.(mp3|m4a|ogg|wav)$/i.test(url.pathname)) return;
  if (request.headers.get("range")) return;

  if (request.mode === "navigate") {
    /* صفحات HTML فقط (كشرح الحديث المكتوب)؛ لا نخزن ردًّا غير HTML مكان الصفحة الرئيسية */
    event.respondWith(
      fetch(request).then(function (response) {
        var type = response.headers.get("content-type") || "";
        if (response.ok && type.indexOf("text/html") !== -1 &&
            (url.pathname === self.registration.scope.replace(self.location.origin, "") ||
             /\/index\.html$/.test(url.pathname))) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put("index.html", copy); });
        }
        return response;
      }).catch(function () {
        return caches.match("index.html");
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(function (cached) {
      var network = fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function () { return cached; });
      return cached || network;
    })
  );
});
