// O Box 10 antigo (tudo junto) ficava instalado nesta pasta. Este arquivo apaga aquela versão
// guardada no aparelho, para a página inicial nova e os dois apps abrirem certinho.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // só a cópia antiga desta pasta (outros apps do mesmo endereço ficam intactos)
    for (const k of await caches.keys()) if (k.endsWith('/box10/')) await caches.delete(k)
    await self.registration.unregister()
    for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url)
  })())
})
