/* Contraseña propia (opcional) para entrar en lugar del IdEA.
   Uso: <script src="clave-propia.js" data-idea="idDelCampoIdEA" [data-mod="10.12.0"]></script>
   data-obligatoria="idDelProyectoFirebase": en ese proyecto nadie sigue usando el IdEA como contraseña.
   Al entrar (o si ya estaba dentro) la app pide crear una propia y no deja seguir sin ella.
   Se carga DESPUÉS de firebase-auth(-compat). Si la persona escribe su contraseña,
   se usa en vez del IdEA; si marca la casilla, al entrar puede ponerse o cambiar la suya. */
(function () {
  var S = document.currentScript;
  var IDS = ((S && S.dataset.idea) || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  var MOD = S && S.dataset.mod; // versión de firebase-auth modular (si la app no usa compat)
  var K = 'cc-tengo-clave';
  var OBL = (S && S.dataset.obligatoria) || '';
  var DEMO = /[?&]demo\b/.test(location.search);
  var entrando = false;
  var usuario = function (email) { return norm(String(email || '').split('@')[0]); };
  var obliga = function (a) { try { return !!OBL && !DEMO && a.app.options.projectId === OBL; } catch (x) { return false; } };
  var marcar = function (email) { try { localStorage.setItem(K, '1'); localStorage.setItem('cc-propia-' + usuario(email), '1'); } catch (x) {} };
  var marcada = function (email) { try { return localStorage.getItem('cc-propia-' + usuario(email)) === '1'; } catch (x) { return false; } };
  function avisar(t) { var d = document.getElementById('ccAviso'); if (d) d.textContent = t || ''; }
  var norm = function (s) { return String(s || '').trim().toLowerCase(); };

  function campoIdea() { for (var i = 0; i < IDS.length; i++) { var e = document.getElementById(IDS[i]); if (e && e.offsetParent !== null) return e; } return document.getElementById(IDS[0]); }
  function claveEscrita() { var c = document.getElementById('ccClave'); return c ? c.value : ''; }
  function quiereCambiar() { var c = document.getElementById('ccCambiar'); return !!(c && c.checked); }
  function aplica(email) {
    var e = campoIdea(); if (!e || !claveEscrita()) return false;
    return norm(String(email).split('@')[0]) === norm(e.value);
  }

  function pintar() {
    if (document.getElementById('ccCaja')) return;
    var e = campoIdea(); if (!e) return;
    var caja = document.createElement('div');
    caja.id = 'ccCaja';
    caja.style.cssText = 'margin:8px 0 10px;font-size:13px;text-align:left';
    caja.innerHTML =
      '<a href="#" id="ccLink" style="color:#475569;text-decoration:underline">🔒 Tengo contraseña propia</a>' +
      '<div id="ccCampo" style="display:none;margin-top:6px"><input type="password" id="ccClave" placeholder="Tu contraseña de esta app" autocomplete="off" ' +
      'style="width:100%;box-sizing:border-box;padding:10px 12px;border:2px solid #d6dde6;border-radius:10px;font-size:15px"></div>' +
      '<label style="display:flex;gap:8px;align-items:center;margin-top:8px;color:#475569;cursor:pointer"><input type="checkbox" id="ccCambiar"> Ponerme o cambiar mi contraseña al entrar</label>';
    if (OBL) caja.innerHTML =
      '<label for="ccClave" style="display:block;font-weight:800;margin:0 0 4px">Contraseña</label>' +
      '<input type="password" id="ccClave" autocomplete="current-password" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1.5px solid #d6dde6;border-radius:10px;font-size:16px">' +
      '<div style="color:#475569;margin-top:5px;line-height:1.4">¿Es tu primera vez? <b>Déjala vacía</b> y la app te pedirá que te inventes una.</div>' +
      '<div id="ccAviso" role="alert" style="color:#b42318;font-weight:700;line-height:1.4;margin-top:4px"></div>' +
      '<label style="display:flex;gap:8px;align-items:center;margin-top:8px;color:#475569;cursor:pointer;font-weight:400"><input type="checkbox" id="ccCambiar" style="width:17px;height:17px"> Cambiar mi contraseña al entrar</label>';
    e.insertAdjacentElement('afterend', caja);
    var abrir = OBL ? function () {} : function (ev) { if (ev) ev.preventDefault(); document.getElementById('ccCampo').style.display = ''; document.getElementById('ccLink').style.display = 'none'; };
    if (!OBL) document.getElementById('ccLink').onclick = function (ev) { abrir(ev); document.getElementById('ccClave').focus(); };
    try { if (localStorage.getItem(K) === '1') abrir(); } catch (x) {}
    document.getElementById('ccClave').addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }
    });
  }

  function modal(actualizar) {
    return new Promise(function (resolve) {
      var m = document.createElement('div');
      m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;z-index:2147483000;padding:20px;font-family:system-ui,sans-serif';
      m.innerHTML = '<div style="background:#fff;border-radius:14px;padding:24px;max-width:400px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.3);text-align:left">' +
        '<h3 style="margin:0 0 8px;color:#1e3a5f">🔒 Tu contraseña de esta app</h3>' +
        '<p style="font-size:13px;color:#475569;margin:0 0 12px;line-height:1.5">A partir de ahora entrarás con tu IdEA <b>y esta contraseña</b>. Que no sea la de Séneca. Mínimo 8 caracteres.</p>' +
        '<input type="password" id="ccA" placeholder="Nueva contraseña" autocomplete="new-password" style="width:100%;box-sizing:border-box;padding:10px;border:2px solid #d6dde6;border-radius:8px;font-size:15px;margin-bottom:8px">' +
        '<input type="password" id="ccB" placeholder="Repite la contraseña" autocomplete="new-password" style="width:100%;box-sizing:border-box;padding:10px;border:2px solid #d6dde6;border-radius:8px;font-size:15px">' +
        '<div id="ccE" style="color:#dc2626;font-size:13px;min-height:18px;margin:8px 0"></div>' +
        '<div style="display:flex;gap:8px"><button id="ccOk" style="flex:1;background:#2563eb;color:#fff;border:none;border-radius:8px;padding:11px;font-weight:700;cursor:pointer">Guardar</button>' +
        '<button id="ccNo" style="background:#f1f5f9;border:none;border-radius:8px;padding:11px 14px;cursor:pointer">Ahora no</button></div></div>';
      document.body.appendChild(m);
      var fin = function (v) { m.remove(); resolve(v); };
      m.querySelector('#ccNo').onclick = function () { fin(false); };
      m.querySelector('#ccOk').onclick = function () {
        var a = m.querySelector('#ccA').value, b = m.querySelector('#ccB').value, er = m.querySelector('#ccE');
        if (a.length < 8) { er.textContent = 'Tiene que tener al menos 8 caracteres.'; return; }
        if (a !== b) { er.textContent = 'Las dos contraseñas no coinciden.'; return; }
        Promise.resolve(actualizar(a)).then(function () {
          try { localStorage.setItem(K, '1'); } catch (x) {}
          alert('✅ Contraseña guardada. La próxima vez entra con tu IdEA y esta contraseña («🔒 Tengo contraseña propia»).');
          fin(true);
        }).catch(function (e) { er.textContent = 'No se pudo guardar (' + (e.code || e.message) + '). Sal, vuelve a entrar y repítelo.'; });
      };
    });
  }

  // Versión obligatoria: no se cierra hasta poner la contraseña (o salir de la cuenta)
  function modalObligatoria(user, auth) {
    return new Promise(function (resolve) {
      var m = document.createElement('dialog');
      m.setAttribute('aria-labelledby', 'ccoT');
      m.style.cssText = 'border:0;border-radius:16px;padding:24px;max-width:420px;width:calc(100vw - 32px);margin:auto;box-shadow:0 20px 60px rgba(0,0,0,.3);font-family:inherit;color:#1c2638;background:#fff;text-align:left';
      var campo = 'width:100%;box-sizing:border-box;padding:11px 12px;border:1.5px solid #c9d3e3;border-radius:10px;font-size:16px;margin:4px 0 12px;background:#fff;color:#1c2638';
      m.innerHTML = '<h2 id="ccoT" style="margin:0 0 8px;font-size:1.25rem;color:#1f3f7a">🔒 Ponte tu contraseña</h2>' +
        '<p style="margin:0 0 14px;line-height:1.5;font-size:.95rem">Solo se hace <b>una vez</b>. Invéntate una que no uses en otro sitio, tampoco la de Séneca.</p>' +
        '<label for="ccoA" style="font-weight:800;font-size:.9rem;display:block;margin:0">Nueva contraseña (8 caracteres o más)</label><input type="password" id="ccoA" autocomplete="new-password" style="' + campo + '">' +
        '<label for="ccoB" style="font-weight:800;font-size:.9rem;display:block;margin:0">Escríbela otra vez</label><input type="password" id="ccoB" autocomplete="new-password" style="' + campo + '">' +
        '<label style="display:flex;gap:8px;align-items:center;font-size:.9rem;font-weight:400;margin:0;color:inherit"><input type="checkbox" id="ccoV" style="width:17px;height:17px"> Ver lo que escribo</label>' +
        '<div id="ccoE" role="alert" style="color:#b42318;font-size:.9rem;font-weight:700;min-height:1.4em;margin:8px 0"></div>' +
        '<button type="button" id="ccoOk" style="width:100%;background:#2f5fb3;color:#fff;border:0;border-radius:10px;padding:12px;font-weight:800;font-size:1rem;cursor:pointer">Guardar y entrar</button>' +
        '<button type="button" id="ccoX" style="width:100%;background:none;color:#475569;border:0;padding:12px 0 0;font-size:.9rem;text-decoration:underline;cursor:pointer">No soy yo: salir</button>';
      document.body.appendChild(m);
      var q = function (i) { return m.querySelector(i); }, ok = q('#ccoOk'), a = q('#ccoA'), b = q('#ccoB'), er = q('#ccoE');
      m.addEventListener('cancel', function (ev) { ev.preventDefault(); });
      m.addEventListener('close', function () { if (m.isConnected) m.showModal(); });   // Escape dos veces
      q('#ccoV').onchange = function () { a.type = b.type = this.checked ? 'text' : 'password'; };
      var guardar = function () {
        var v = a.value, u = usuario(user.email);
        if (v.length < 8) { er.textContent = 'Tiene que tener al menos 8 caracteres.'; a.focus(); return; }
        if (norm(v).indexOf(u) >= 0 || /^(.)\1+$/.test(v) || /^(12345678|123456789|1234567890|87654321|contraseña|capitulaciones)$/i.test(v)) { er.textContent = 'Esa es muy fácil de adivinar. Prueba con otra.'; a.focus(); return; }
        if (v !== b.value) { er.textContent = 'Las dos no coinciden.'; b.focus(); return; }
        ok.disabled = true; ok.textContent = 'Guardando…'; er.textContent = '';
        user.updatePassword(v).then(function () { marcar(user.email); m.remove(); resolve(true); }).catch(function (e) {
          ok.disabled = false; ok.textContent = 'Guardar y entrar';
          er.textContent = e.code === 'auth/network-request-failed' ? 'No hay conexión. Inténtalo otra vez.' : 'No se ha podido guardar. Sal, vuelve a entrar y repítelo.';
        });
      };
      ok.onclick = guardar;
      [a, b].forEach(function (x) { x.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); guardar(); } }); });
      q('#ccoX').onclick = function () { auth.signOut().catch(function () {}).then(function () { location.reload(); }); };
      m.showModal(); a.focus();
    });
  }
  // Quien ya tenía la sesión abierta: se comprueba una vez si su contraseña sigue siendo el usuario
  async function revisarSesion(auth, user) {
    if (!user || !user.email || marcada(user.email)) return;
    try { await user.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(user.email, usuario(user.email))); }
    catch (e) { if (/wrong-password|invalid-credential|invalid-login-credentials/.test(e.code || '')) marcar(user.email); return; }
    await modalObligatoria(user, auth);
    var c = campoIdea(); if (c && c.offsetParent !== null) avisar('Contraseña guardada. Ya puedes entrar con ella.');
  }
  if (OBL && !DEMO && window.firebase) (function esperar(n) {
    var ap = (firebase.apps || []).find(function (x) { return x.options && x.options.projectId === OBL; });
    if (!ap) { if (n < 60) setTimeout(function () { esperar(n + 1); }, 250); return; }
    var quitar = ap.auth().onAuthStateChanged(function (u) { setTimeout(function () { quitar(); }, 0); if (u && !entrando) revisarSesion(ap.auth(), u); });
  })(0);

  function errorClave(e) {
    if (e && e.code === 'auth/too-many-requests') return e;
    var x = new Error('La contraseña no es correcta. Si no te has puesto contraseña, deja ese campo vacío.');
    x.code = 'cc/clave-incorrecta';
    alert(x.message);
    return x;
  }

  // ---- Apps con firebase compat: se intercepta el método de acceso ----
  if (window.firebase && firebase.auth && firebase.auth.Auth) {
    var P = firebase.auth.Auth.prototype, orig = P.signInWithEmailAndPassword;
    P.signInWithEmailAndPassword = async function (email, pass) {
      var usar = aplica(email), cred, self = this;
      if (obliga(self)) {
        entrando = true; avisar('');
        var propia = usar && norm(claveEscrita()) !== norm(pass);
        try { cred = await orig.call(self, email, propia ? claveEscrita() : pass); }
        catch (e) {
          if (!/wrong-password|invalid-credential|invalid-login-credentials/.test(e.code || '')) { entrando = false; throw e; }
          if (propia) { propia = false; try { cred = await orig.call(self, email, pass); } catch (e2) { entrando = false; avisar('La contraseña no es correcta. Si no la recuerdas, díselo a Víctor.'); throw e; } }
          else { entrando = false; avisar('Si ya te pusiste contraseña, escríbela aquí.'); var c = document.getElementById('ccClave'); if (c) c.focus(); throw e; }
        }
        if (!propia) await modalObligatoria(cred.user, self);
        else { marcar(email); if (quiereCambiar()) await modal(function (n) { return cred.user.updatePassword(n); }); }
        return cred;
      }
      try { cred = await orig.call(self, email, usar ? claveEscrita() : pass); }
      catch (e) {
        if (!usar) throw e;
        // Si la contraseña falla (p. ej. la rellenó el navegador), se prueba con el IdEA
        try { cred = await orig.call(self, email, pass); } catch (e2) { throw errorClave(e); }
      }
      if (quiereCambiar() && cred && cred.user) await modal(function (n) { return cred.user.updatePassword(n); });
      return cred;
    };
  }

  // ---- Apps con firebase modular: la app llama a window.ccEntrar(signIn, auth, email, pass) ----
  window.ccEntrar = async function (signIn, auth, email, pass) {
    var usar = aplica(email), cred;
    try { cred = await signIn(auth, email, usar ? claveEscrita() : pass); }
    catch (e) {
      if (!usar) throw e;
      try { cred = await signIn(auth, email, pass); } catch (e2) { throw errorClave(e); }
    }
    if (quiereCambiar() && cred && cred.user) {
      await modal(async function (n) {
        var m = await import('https://www.gstatic.com/firebasejs/' + (MOD || '10.12.0') + '/firebase-auth.js');
        return m.updatePassword(cred.user, n);
      });
    }
    return cred;
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pintar); else pintar();
  setTimeout(pintar, 1500);

  // Aviso de novedad (una sola vez por dispositivo)
  try {
    if (!OBL && !localStorage.getItem('cc-nov-clave-1')) {
      localStorage.setItem('cc-nov-clave-1', '1');
      window.addEventListener('load', function () {
        var t = document.createElement('div');
        t.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);background:#1e293b;color:#fff;padding:12px 16px;border-radius:12px;font:14px system-ui,sans-serif;z-index:2147483000;max-width:92vw;box-shadow:0 10px 30px rgba(0,0,0,.3)';
        t.innerHTML = '✨ <b>Novedad:</b> ya puedes entrar con una <b>contraseña propia</b> en vez de solo con el IdEA (opcional). <button style="margin-left:8px;background:#fff;color:#1e293b;border:none;border-radius:6px;padding:4px 10px;cursor:pointer">Vale</button>';
        t.querySelector('button').onclick = function () { t.remove(); };
        document.body.appendChild(t); setTimeout(function () { t.remove(); }, 12000);
      });
    }
  } catch (x) {}
})();
