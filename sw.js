var C = 'schiesstimer-v19';
var WAIT = 2000;   // ms: danach startet die gespeicherte Version, auch wenn das Netz noch hängt
self.addEventListener('install', function(e){
  self.skipWaiting();
  e.waitUntil(caches.open(C).then(function(c){
    /* Ohne Startseite schlägt die Installation fehl, dann bleibt die alte Version samt Speicher erhalten */
    return c.add(new Request('./', {cache:'reload'})).then(function(){
      return Promise.all(['manifest.webmanifest', 'apple-touch-icon.png', 'icon-192.png'].map(function(u){
        return c.add(u).catch(function(){});
      }));
    });
  }));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(ks){
    return Promise.all(ks.filter(function(k){ return k !== C; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener('fetch', function(e){
  var q = e.request;
  if(q.method !== 'GET' || new URL(q.url).origin !== self.location.origin) return;
  var net = fetch(q).then(function(r){
    /* nur echte Antworten speichern, keine Fehler- oder WLAN-Anmeldeseiten */
    if(!r.ok || r.redirected) return {r:r, ok:false};
    var cp = r.clone();
    return caches.open(C).then(function(c){ return c.put(q, cp); }).catch(function(){}).then(function(){ return {r:r, ok:true}; });
  });
  e.waitUntil(net.catch(function(){}));
  e.respondWith(caches.match(q, {ignoreSearch:true}).then(function(m){
    return m || (q.mode === 'navigate' ? caches.match('./') : undefined);
  }).then(function(m){
    if(!m) return net.then(function(x){ return x.r; });
    return Promise.race([
      net.then(function(x){ return x.ok ? x.r : m; }, function(){ return m; }),
      new Promise(function(ok){ setTimeout(function(){ ok(m); }, WAIT); })
    ]);
  }));
});
