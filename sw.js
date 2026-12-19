// カエシの Service Worker(圏外でもアプリを開くための仕組み)
// 版の名前と保存するファイル一覧は、ビルド時に下の2行へ埋め込まれる。
// 会話の内容は扱わない。保存するのはアプリ本体のファイルだけ。
const VERSION = "kaeshi-1uqjjr9";
const PRECACHE = [
  "./",
  "./assets/generate-CA2DYtov.js",
  "./assets/generate-DJwRD4ch.css",
  "./assets/main-DoUCVg7F.js",
  "./assets/webllm-Cy9yXdMc.js",
  "./icons/apple-touch-icon-180.png",
  "./icons/favicon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./manifest.webmanifest"
];
/** アプリ本体が使う部品(これ以外の部品は、使っても保存しない。管理画面の部品など) */
const APP_FILES = ["./assets/generate-CA2DYtov.js","./assets/generate-DJwRD4ch.css","./assets/lib-Ppwc0xND.js","./assets/main-DoUCVg7F.js","./assets/webllm-Cy9yXdMc.js"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("kaeshi-") && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // 他のサイトへの通信には手を出さない
  if (url.origin !== self.location.origin) return;

  // アプリの入口を開くときは、保存済みのものを使う(圏外でも開ける)
  const scope = new URL(self.registration.scope);
  const isAppEntry = url.pathname === scope.pathname || url.pathname === `${scope.pathname}index.html`;
  if (req.mode === "navigate" && isAppEntry) {
    event.respondWith(
      caches.match(new URL("./", self.registration.scope).href, { cacheName: VERSION, ignoreVary: true }).then((hit) => hit ?? fetch(req)),
    );
    return;
  }
  // それ以外のページ(管理画面など)と、公開中のナレッジは、いつも最新を取りに行く
  if (req.mode === "navigate" || url.pathname.includes("/config/")) return;

  // それ以外は、保存済みならそれを使い、なければ通信する。
  // アプリ本体の部品(小さいAIの部品など)は、一度取ったら保存して圏外でも使えるようにする
  event.respondWith(
    caches.match(req, { cacheName: VERSION, ignoreVary: true }).then(
      (hit) =>
        hit ??
        fetch(req).then((res) => {
          const rel = `./${url.pathname.slice(scope.pathname.length)}`;
          if (res.ok && APP_FILES.includes(rel)) {
            const copy = res.clone();
            void caches.open(VERSION).then((cache) => cache.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
