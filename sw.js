/* دار أُسوة للعلوم الشرعية — قسم المبتدئات */
var CACHE = "dar-uswa-v24-20261227g";
/* ذاكرة دائمة للأصول (صور الصفحات والأغلفة ونصوص الفقهاء):
   لا تُمسح عند تحديث هيكل الموقع حتى لا تُعاد تنزيلات الصفحات المقروءة */
var RUNTIME = "dar-uswa-runtime-v1";
var SHELL = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "assets/logo-dar-uswa-960.webp?v=20261227g",
  "assets/icon-192.png?v=20261227g"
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
        return (key === CACHE || key === RUNTIME) ? null : caches.delete(key);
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

  var scopePath = self.registration.scope.replace(self.location.origin, "");
  var isHome = url.pathname === scopePath || /\/index\.html$/.test(url.pathname);

  if (request.mode === "navigate") {
    if (isHome) {
      /* الصفحة الرئيسية: تُعرض فورًا من الذاكرة إن وجدت، وتُحدّث في الخلفية،
         فلا تنتظر الطالبة الشبكة في كل زيارة */
      event.respondWith(
        caches.open(CACHE).then(function (cache) {
          return cache.match("index.html").then(function (cached) {
            var network = fetch(request).then(function (response) {
              var type = response.headers.get("content-type") || "";
              if (response.ok && type.indexOf("text/html") !== -1) {
                cache.put("index.html", response.clone());
              }
              return response;
            }).catch(function () { return cached; });
            return cached || network;
          });
        })
      );
      return;
    }
    /* صفحات HTML أخرى (كشرح الحديث المكتوب): الشبكة أولًا، والذاكرة عند الانقطاع */
    event.respondWith(
      fetch(request).then(function (response) {
        var type = response.headers.get("content-type") || "";
        if (response.ok && type.indexOf("text/html") !== -1) {
          var copy = response.clone();
          caches.open(RUNTIME).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function () {
        return caches.match(request).then(function (cached) {
          return cached || caches.match("index.html");
        });
      })
    );
    return;
  }

  if (url.pathname.indexOf("/assets/") !== -1) {
    /* الأصول: من الذاكرة الدائمة فورًا دون إعادة تحقق من الشبكة في كل مرة،
       وما تغيّر منها يحمل رقم إصدار جديدًا في رابطه */
    event.respondWith(
      caches.open(RUNTIME).then(function (cache) {
        return cache.match(request).then(function (cached) {
          if (cached) return cached;
          return fetch(request).then(function (response) {
            if (response && response.ok) cache.put(request, response.clone());
            return response;
          });
        });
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
