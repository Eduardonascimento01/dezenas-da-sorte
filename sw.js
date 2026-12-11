// sw.js - Guarda só os arquivos do site para abrir sem internet.
// Nunca guarda as respostas das APIs (os resultados precisam vir sempre novos).

const CACHE_NAME = "dezenas-v1";
const ARQUIVOS = [
  "./",
  "./index.html",
  "./estilo.css",
  "./jogos.js",
  "./gerador.js",
  "./dados.js",
  "./app.js",
  "./manifest.webmanifest",
  "./icone-32.png",
  "./icone-64.png",
  "./icone-180.png",
  "./icone-192.png",
  "./icone-512.png",
  "./icone-maskable-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ARQUIVOS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((chaves) => Promise.all(chaves.filter((c) => c !== CACHE_NAME).map((c) => caches.delete(c)))));
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  // Só os arquivos do próprio site. APIs e outros endereços passam direto.
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((resp) => {
        if (resp && resp.status === 200 && resp.type === "basic") {
          const copia = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copia));
        }
        return resp;
      })
      .catch(() => caches.match(event.request))
  );
});
