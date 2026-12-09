// ─── Nombres del alumnado en la nube, cifrados ───
// Los nombres completos se guardan cifrados (AES-GCM) junto a las siglas:
//   grupos/<gid>/nom/<aid>  ·  apertura/<srv>/nom/<aid>
// La llave está en grupos/<gid>/_k y apertura/_k (solo la leen quienes tienen acceso según las reglas).
// Cada dispositivo sigue usando su copia local (programas-nombres-…); aquí se sincroniza en los dos sentidos.
(function () {
  const LS = Storage.prototype.setItem, B64 = u => btoa(String.fromCharCode(...new Uint8Array(u))), U8 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const KLOC = () => 'programas-k-' + CURSO, sucios = new Set(), dec = new Map();
  let llave = null, llaveTxt = '', enMarcha = false, otraVez = false, tmr = null;

  // Qué se ha cambiado a mano en este dispositivo (para subirlo, aunque ya hubiera otro nombre en la nube)
  Storage.prototype.setItem = function (k, v) {
    try {
      if (this === localStorage && /^programas-nombres-/.test(k) && !/-sup$/.test(k)) {
        const ant = JSON.parse(this.getItem(k) || '{}'), nue = JSON.parse(v || '{}');
        Object.keys(nue).forEach(aid => { if (nue[aid] && nue[aid] !== ant[aid]) sucios.add(k + '|' + aid); });
        programarSync();
      }
    } catch (e) { }
    return LS.call(this, k, v);
  };

  const ambito = k => k.startsWith('programas-nombres-apertura-') ? ['apertura', k.slice(27)] : ['grupos', k.slice(18)];
  const nodo = (t, id) => t === 'apertura' ? ((D.apertura || {})[id] || null) : ((D.grupos || {})[id] || null);
  const ruta = (t, id) => (t === 'apertura' ? 'apertura/' : 'grupos/') + id + '/nom';
  const claveLoc = (t, id) => t === 'apertura' ? 'programas-nombres-apertura-' + id : 'programas-nombres-' + id;
  const puedoEscribir = t => t === 'apertura' ? puedeApt() : !esMon();
  const leerLoc = k => { try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) { return {}; } };

  async function importar(txt) { return crypto.subtle.importKey('raw', U8(txt), 'AES-GCM', false, ['encrypt', 'decrypt']); }
  async function cifrar(t) { const iv = crypto.getRandomValues(new Uint8Array(12)); return B64(iv) + ':' + B64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, llave, new TextEncoder().encode(t))); }
  async function descifrar(c) {
    if (dec.has(c)) return dec.get(c);
    try { const [iv, ct] = String(c).split(':'); const t = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: U8(iv) }, llave, U8(ct))); dec.set(c, t); return t; } catch (e) { return ''; }
  }

  async function conseguirLlave() {
    let txt = (D.apertura || {})._k || '';
    if (!txt) for (const g of Object.values(D.grupos || {})) if (g && g._k) { txt = g._k; break; }
    if (!txt) { try { txt = localStorage.getItem(KLOC()) || ''; } catch (e) { } }
    if (!txt && !esMon() && conectar._sync) {   // la crea dirección, una sola vez, cuando ya ha leído los datos
      txt = B64(crypto.getRandomValues(new Uint8Array(32)));
    }
    if (!txt) return false;
    if (txt !== llaveTxt) { llave = await importar(txt); llaveTxt = txt; dec.clear(); try { LS.call(localStorage, KLOC(), txt); } catch (e) { } }
    // Dirección deja la llave donde la pueden leer las monitoras
    if (!esMon()) {
      if ((D.apertura || {})._k !== txt) guardar('apertura/_k', txt);
      Object.entries(D.grupos || {}).forEach(([gid, g]) => { if (g && g._k !== txt) guardar('grupos/' + gid + '/_k', txt); });
    }
    return true;
  }

  async function sync() {
    if (window._demo || !PERFIL || !BASE) return;
    if (enMarcha) { otraVez = true; return; }
    enMarcha = true; let cambio = false;
    try {
      if (!(await conseguirLlave())) return;
      const ambitos = [];
      Object.keys(D.grupos || {}).forEach(gid => ambitos.push(['grupos', gid]));
      if (puedeApt() && typeof SRV !== 'undefined') misSrv().forEach(s => ambitos.push(['apertura', s]));
      for (const [t, id] of ambitos) {
        const n = nodo(t, id); if (!n) continue;
        const kl = claveLoc(t, id), loc = leerLoc(kl), nube = n.nom || {}, al = n.alumnos || {}, w = puedoEscribir(t);
        // 1) Lo cambiado aquí (o lo que la nube aún no tiene) se sube cifrado
        if (w) for (const aid of Object.keys(loc)) {
          if (!al[aid] || !loc[aid]) continue;
          const s = sucios.has(kl + '|' + aid);
          if (s || !nube[aid]) { const c = await cifrar(loc[aid]); dec.set(c, loc[aid]); guardar(ruta(t, id) + '/' + aid, c); nube[aid] = c; }
          sucios.delete(kl + '|' + aid);
        }
        // Fichas borradas: fuera también su nombre
        if (w) Object.keys(nube).forEach(aid => { if (!al[aid]) guardar(ruta(t, id) + '/' + aid, null); });
        // 2) Lo que hay en la nube pasa a este dispositivo
        const nuevo = Object.assign({}, loc);
        for (const [aid, c] of Object.entries(nube)) { if (!al[aid]) continue; const txt = await descifrar(c); if (txt && nuevo[aid] !== txt) { nuevo[aid] = txt; cambio = true; } }
        if (cambio) try { LS.call(localStorage, kl, JSON.stringify(nuevo)); } catch (e) { }
      }
      avisarCambios();
    } catch (e) { console.warn('Nombres en la nube:', e); }
    finally {
      enMarcha = false;
      if (cambio) { if (!editando() && !document.querySelector('dialog[open]')) _render(); else pend = true; }
      if (otraVez) { otraVez = false; programarSync(); }
    }
  }
  function programarSync() { clearTimeout(tmr); tmr = setTimeout(sync, 700); }
  // Si llegaron nombres con una ventana abierta (p. ej. Novedades), se pintan al cerrarla
  let pend = false;
  const pintarPend = () => setTimeout(() => { if (pend && !editando() && !document.querySelector('dialog[open]')) { pend = false; _render(); } }, 50);
  document.addEventListener('close', pintarPend, true);
  document.addEventListener('focusout', pintarPend, true);

  // ─── Aviso a las monitoras: alumnado nuevo o de baja en sus listas ───
  function avisarCambios() {
    if (!esMon()) return;
    const hoy = hoyIso(), L = [];
    const listas = [];
    if (!(PERFILES[PERFIL] || {}).soloApt) Object.entries(D.grupos || {}).filter(([, g]) => miGrupo(g)).forEach(([gid, g]) => listas.push(['g-' + gid, g.nombre || 'Grupo', g.alumnos || {}, leerLoc(claveLoc('grupos', gid))]));
    if (puedeApt() && typeof SRV !== 'undefined') misSrv().forEach(s => { const n = nodo('apertura', s); if (n) listas.push(['a-' + s, SRV[s].n, n.alumnos || {}, leerLoc(claveLoc('apertura', s))]); });
    listas.forEach(([id, nom, al, N]) => {
      const k = 'programas-visto-' + PERFIL + '-' + CURSO + '-' + id; let visto = null;
      try { visto = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { }
      const ahora = {}; Object.entries(al).forEach(([aid, a]) => ahora[aid] = a.baja || '');
      if (visto) Object.entries(ahora).forEach(([aid, b]) => {
        const quien = N[aid] || al[aid].siglas, cur = al[aid].curso ? ' (' + al[aid].curso + ')' : '';
        if (!(aid in visto) && !b) L.push('🆕 <b>' + esc(quien) + '</b>' + esc(cur) + ' · nuevo/a en ' + esc(nom));
        else if (b && (aid in visto) && !visto[aid]) L.push('🚪 <b>' + esc(quien) + '</b>' + esc(cur) + ' · de baja en ' + esc(nom) + (b ? ' desde el ' + esc(fechaCorta(b)) : ''));
      });
      try { LS.call(localStorage, k, JSON.stringify(ahora)); } catch (e) { }
    });
    if (L.length) mostrarAviso(L);
  }
  function mostrarAviso(L) {
    let c = document.getElementById('avisoAlumnado');
    if (!c) {
      c = document.createElement('div'); c.id = 'avisoAlumnado';
      c.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:9999;background:#fff;border:2px solid var(--primary,#2563eb);border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.25);padding:14px 16px;max-width:min(520px,94vw);max-height:60vh;overflow:auto;font-size:.95rem;line-height:1.5';
      c.innerHTML = '<b style="font-size:1.05rem">👀 Cambios en tu lista</b><div id="avisoAlumnadoL" style="margin:8px 0"></div><button class="btn" style="width:100%">Entendido</button>';
      c.querySelector('button').onclick = () => c.remove();
      document.body.appendChild(c);
    }
    c.querySelector('#avisoAlumnadoL').innerHTML += L.map(x => '<div>' + x + '</div>').join('');
  }

  // Cada vez que llegan datos (y se pinta), se sincroniza
  const _render = render;
  render = function () { _render(); programarSync(); };
})();
