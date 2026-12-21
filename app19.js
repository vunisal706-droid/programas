// Programas del cole · Reuniones quincenales del PROA: orden del día sencillo y fechas sin caer en festivo
'use strict';
// Las casillas para marcar de cada punto están en sala.html (OPC); se reconocen por el principio del título
const ORDEN_QUINCENAL = '1. Asistencia y puntualidad del grupo.\n2. Tareas y contenidos de clase que conviene reforzar en el Acompañamiento.\n3. Evolución general del grupo.\n4. Acuerdos para la próxima quincena.';
const ORDEN_VIEJO = /^1\. Asistencia y puntualidad de la quincena\.\n2\. Tareas y contenidos de clase[^\n]*\n3\. Evolución de cada alumno\/a[^\n]*\n4\. Comunicación con las familias[^\n]*\n5\. Acuerdos para la próxima quincena\.?$/;
// Día de la reunión: siempre lunes. Si ese lunes no hay cole, el siguiente lunes con cole
function fechaReunion(f) {
  const d = new Date(f + 'T12:00'); d.setDate(d.getDate() + ((8 - d.getDay()) % 7));
  for (let i = 0; i < 20 && sinCole(iso(d)); i++) d.setDate(d.getDate() + 7);
  return iso(d);
}
// Reuniones del curso 2026/27 que cayeron en lunes sin cole y no estaban en lunes (decidido por Dirección, dic 2026)
const A_LUNES = { '2026-12-08': '2027-01-11', '2026-12-18': '2027-01-11', '2027-01-05': '2027-01-25', '2027-01-08': '2027-01-25', '2027-03-02': '2027-03-08', '2027-03-05': '2027-03-08' };
// Una sola vez, al entrar Dirección: solo toca reuniones pendientes en las que nadie ha escrito
async function ordenarQuincenales() {
  if (esMon() || !PERFIL || (D.ajustes || {}).quincLunes) return;
  let n = 0, fallos = 0;
  for (const [k, r0] of Object.entries(D.reuniones || {})) {
    if (!r0 || r0.tipo !== 'quincenal' || !r0.fecha || !r0.prevista || r0.salaAport) continue;
    const cambio = {};
    if (ORDEN_VIEJO.test((r0.acuerdos || '').trim())) cambio.acuerdos = ORDEN_QUINCENAL;
    if (A_LUNES[r0.fecha]) cambio.fecha = A_LUNES[r0.fecha];
    if (!Object.keys(cambio).length) continue;
    try {
      if (r0.sala) {
        const s = (await db.ref('programas_salas/' + r0.sala).once('value')).val() || {};
        if (Object.keys(s.aport || {}).length || (s.part || {})._envio) continue;
        const r = Object.assign({}, r0, cambio), P = puntosReunion(r);
        await db.ref('programas_salas/' + r0.sala).update({ puntos: P.map(p => p.t), hints: P.map(p => p.hint), cuando: new Date(r.fecha + 'T12:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }) + (r.hora ? ' · ' + r.hora : '') });
      }
      for (const c of Object.keys(cambio)) await guardar('reuniones/' + k + '/' + c, cambio[c]);
      publicarCita(k, D.reuniones[k]); n++;
    } catch (e) { console.warn('quincenal', e); fallos++; }
  }
  if (!fallos) guardar('ajustes/quincLunes', true);   // si algo falló, se reintenta al volver a entrar
  if (n) { toast('🤝 Reuniones del PROA actualizadas: ' + n); render(); }
}
setInterval(() => { if (!ordenarQuincenales._ya && PERFIL && !esMon() && D && Object.keys(D.reuniones || {}).length && conectar._sync) { ordenarQuincenales._ya = true; ordenarQuincenales(); } }, 3000);

// ─── Anexo XV: botón «No ha asistido» que rellena todo el informe con textos por defecto ───
const XV_NOASIS = {
  q1: 'No procede valorarlo, ya que el alumno/a no ha asistido a las sesiones del programa durante este trimestre.',
  q2: 'No se puede valorar al no haber asistido a ninguna sesión del programa en este trimestre.',
  q3: 'No se puede valorar al no haber asistido a las sesiones del programa.',
  q4: 'Nula, al no haber asistido al programa durante el trimestre.',
  q5: 'No se pueden atribuir mejoras al programa, ya que no ha asistido durante este trimestre.',
  mejora: 'Contactar con la familia para conocer los motivos de la ausencia y valorar su continuidad en el programa. Si no se incorpora, proponer la baja y ofrecer la plaza a otro alumno/a de la lista de suplentes.'
};
const _rInformeXV20 = rInformeXV;
rInformeXV = function (A, tri) {
  let i = 0;
  return _rInformeXV20(A, tri).replace(/<\/summary>/g, m => { const x = A[i++]; return x ? m + '<button type="button" class="btn sec peq" data-xvnoasis="' + x[0] + '" style="margin:6px 6px 0 0">🚫 No ha asistido</button>' : m; });
};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-xvnoasis]'); if (!t) return;
  const aid = t.dataset.xvnoasis, tri = $('triInf') ? +$('triInf').value : 1, g = D.grupos[grupoSel] || {}, S = saberes(g, tri);
  const prev = ((((D.informes || {})[grupoSel] || {})[aid] || {})['t' + tri]) || {};
  if ((Object.keys(prev.e || {}).length || prev.q1 || prev.mejora) && !confirm('Este informe ya tiene datos. ¿Quieres sustituirlos por los de «No ha asistido»?')) return;
  const ev = {}; [1, 2].forEach(k => (S[k - 1] || []).forEach((_, j) => { ev[k + '_' + j] = 'SI'; }));
  guardar('informes/' + grupoSel + '/' + aid + '/t' + tri, Object.assign({ e: ev }, XV_NOASIS));
  render(); toast('Informe rellenado: todo «Sin iniciar» y textos de no asistencia. Puedes retocarlo.');
});

// ─── Anexo XV: firma rápida, una firma real por alumno/a, una detrás de otra ───
// Cada informe lleva su propia firma (las instrucciones del PROA no admiten firmas copiadas).
const _docAnexoXV19 = docAnexoXV;
docAnexoXV = function (gid, tri) {
  if (!esMonitor()) return _docAnexoXV19(gid, tri);
  const g = D.grupos[gid] || {}, A = Object.entries(g.alumnos || {}).sort((a, b) => (a[1].siglas || '').localeCompare(b[1].siglas || ''));
  if (!A.length) return toast('El grupo no tiene alumnado', 'err');
  let d = document.getElementById('dlgFirmaXV');
  if (!d) { d = document.createElement('dialog'); d.id = 'dlgFirmaXV'; document.body.appendChild(d); }
  const F = [];
  const genera = () => {
    const PH = 'data:image/png;base64,FIRMAXV', _ab = abrirAnexo;
    abrirAnexo = (t, pags) => _ab(t, pags.map((p, i) => i % 2 ? p.replace(PH, F[(i - 1) / 2]) : p));
    _firmaTmp = PH; try { _docAnexoXV19(gid, tri); } finally { _firmaTmp = ''; abrirAnexo = _ab; }
  };
  const paso = i => {
    const [aid, a] = A[i];
    d.innerHTML = '<h2>✍️ Firma rápida del informe trimestral</h2>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:4px"><b>' + esc(nombreDe(gid, aid, a)) + '</b><span class="small muted">' + (i + 1) + ' de ' + A.length + '</span></div>' +
      '<div style="height:6px;background:var(--border);border-radius:9px;margin:8px 0"><div style="height:100%;width:' + Math.round(i / A.length * 100) + '%;background:var(--pri,#1a73e8);border-radius:9px"></div></div>' +
      '<p class="small muted">Firma el informe de este alumno/a. Al pulsar «Siguiente» pasa al siguiente.</p>' +
      '<canvas width="560" height="170" style="width:100%;height:170px;border:2px dashed var(--border);border-radius:12px;background:#fff;touch-action:none"></canvas>' +
      '<div class="pie">' + (i ? '<button class="btn sec" data-x="atras">← Atrás</button>' : '') + '<button class="btn sec" data-x="b">Borrar</button><button class="btn sec" data-x="c">Cancelar</button><button class="btn" data-x="ok">' + (i < A.length - 1 ? 'Siguiente →' : '✔ Firmar y generar') + '</button></div>';
    const cv = d.querySelector('canvas'), T = trazoBoli(cv);
    d.onclick = e => { const b = e.target.closest('[data-x]'); if (!b) return; const x = b.dataset.x;
      if (x === 'b') T.borrar();
      else if (x === 'c') d.close();
      else if (x === 'atras') paso(i - 1);
      else { if (!T.hay()) return toast('Firma primero en el recuadro', 'err');
        F[i] = firmaPng(cv);
        if (i < A.length - 1) paso(i + 1); else { d.close(); genera(); } } };
  };
  if (!d.open) d.showModal(); paso(0);
};

// ─── Dirección: «Ver como…» para entrar en la parte de cualquier monitor/a o tutor/a ───
// Solo cambia lo que se ve en este dispositivo; la sesión sigue siendo la de Víctor.
// Las firmas siempre las hace la persona en mano, y las reuniones cada uno con su cuenta.
let VC_REAL = null, VC_TIT = '';
const verComoActivo = () => !!VC_REAL;
function pintaVerComo() {
  let b = $('vcBtn');
  if (!b) { b = document.createElement('button'); b.id = 'vcBtn'; b.className = 'pill'; b.onclick = dlgVerComo; $('perfilPill').before(b); }
  const yo = VC_REAL || PERFIL;
  b.style.display = yo === 'victor' ? '' : 'none';
  b.textContent = VC_REAL ? '↩️ Volver a ' + PERFILES[VC_REAL].nombre : '👁️ Ver como…';
  let a = $('vcAviso');
  if (!a) { a = document.createElement('div'); a.id = 'vcAviso'; a.style.cssText = 'background:#fff4d6;border-bottom:2px solid #f2b938;padding:8px 14px;text-align:center;font-weight:700;font-size:.92rem'; document.querySelector('.header').after(a); }
  a.style.display = VC_REAL ? '' : 'none';
  if (VC_REAL) a.textContent = '👁️ Estás viendo la app como ' + PERFILES[PERFIL].nombre + '. Lo que rellenes se guarda en su parte. Las firmas las tiene que hacer ' + PERFILES[PERFIL].nombre.split(' ')[0] + ' con su mano.';
}
function dlgVerComo() {
  if (VC_REAL) return entraComo(null);
  let d = $('dlgVerComo');
  if (!d) { d = document.createElement('dialog'); d.id = 'dlgVerComo'; document.body.appendChild(d); }
  const L = Object.entries(PERFILES).filter(([, p]) => p.mon || p.tut);
  d.innerHTML = '<h2>👁️ Ver la app como…</h2><p class="small muted">Entras en su parte para revisarla o rellenarla por él/ella. Para volver, pulsa «Volver a Víctor».</p>' +
    '<div style="display:grid;gap:8px;margin-top:10px">' + L.map(([k, p]) => '<button class="btn sec" data-vc="' + k + '" style="justify-content:flex-start;text-align:left">' + p.emoji + ' <b>' + esc(p.nombre) + '</b> <span class="small muted">· ' + esc(p.rol) + '</span></button>').join('') + '</div>' +
    '<div class="pie"><button class="btn sec" data-vc="">Cancelar</button></div>';
  d.onclick = e => { const b = e.target.closest('[data-vc]'); if (!b) return; d.close(); if (b.dataset.vc) entraComo(b.dataset.vc); };
  d.showModal();
}
function entraComo(p) {
  if (p) { if (!VC_REAL) { VC_REAL = PERFIL; VC_TIT = $('tituloApp').innerHTML; } PERFIL = p; }
  else { if (!VC_REAL) return; PERFIL = VC_REAL; VC_REAL = null; }
  grupoSel = null;
  document.body.classList.toggle('mon', esMon());
  $('perfilPill').textContent = PERFILES[PERFIL].emoji + ' ' + PERFILES[PERFIL].nombre.split(' ')[0];
  if (esMon()) { $('tituloApp').innerHTML = 'PROA Andalucía<small>' + (esTut() ? 'Tutoría' : 'Acompañamiento') + ' · ' + esc(PERFILES[PERFIL].nombre) + '</small>'; irA('acomp'); }
  else { $('tituloApp').innerHTML = VC_TIT || $('tituloApp').innerHTML; irA('panel'); }
  pintaVerComo();
}
// No se puede cerrar sesión ni cambiar de perfil mientras se ve como otra persona
$('perfilPill').addEventListener('click', e => { if (VC_REAL) { e.stopImmediatePropagation(); entraComo(null); } }, true);
// Las reuniones quincenales las hace cada persona con su propia cuenta
const _rReunionesEquipo19 = rReunionesEquipo;
rReunionesEquipo = g => VC_REAL ? '<div class="card"><div class="card-h"><h2>🤝 Reuniones quincenales</h2></div><p class="small muted">Las reuniones las hace ' + esc(PERFILES[PERFIL].nombre) + ' con su propia cuenta. Desde «Ver como…» no se entra, para que en el acta salga quien escribe de verdad.</p></div>' : _rReunionesEquipo19(g);
// En cualquier recuadro de firma, recordar quién tiene que firmar
const _trazoBoli19 = trazoBoli;
trazoBoli = function (cv) {
  if (VC_REAL && !cv.previousElementSibling?.classList?.contains('vc-firma')) cv.insertAdjacentHTML('beforebegin', '<p class="vc-firma" style="background:#fff4d6;border-radius:10px;padding:8px 10px;margin:8px 0;font-weight:700">✋ Esta firma la tiene que hacer ' + esc(PERFILES[PERFIL].nombre) + ' con su propia mano.</p>');
  return _trazoBoli19(cv);
};
setInterval(() => { if (PERFIL && !$('vcBtn')) pintaVerComo(); }, 1000);

// ─── Dictado por voz en los recuadros de texto del informe trimestral (Anexo XV) ───
const RecVoz = window.SpeechRecognition || window.webkitSpeechRecognition;
let vozActiva = null;
function dictar(ta, btn) {
  if (vozActiva) { const [r, b] = vozActiva; vozActiva = null; r.stop(); if (b === btn) return; }
  const r = new RecVoz(); r.lang = 'es-ES'; r.continuous = true; r.interimResults = true;
  const sel = 'textarea[data-inf="' + ta.dataset.inf + '"][data-k="' + ta.dataset.k + '"]', vivo = () => document.querySelector(sel) || ta;
  const base = ta.value.trim(); let fin = '';
  const pon = extra => { const t = (fin + extra).trim(); ta = vivo(); ta.value = base + (base && t ? ' ' : '') + (t ? t.charAt(0).toUpperCase() + t.slice(1) : ''); };
  r.onresult = e => { let tmp = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i][0].transcript; if (e.results[i].isFinal) fin += ' ' + x; else tmp += ' ' + x; } pon(tmp); };
  r.onerror = e => { if (e.error === 'not-allowed') toast('Permite el micrófono para dictar', 'err'); else if (e.error !== 'no-speech' && e.error !== 'aborted') toast('No se pudo dictar: ' + e.error, 'err'); };
  r.onend = () => { btn = (vivo().nextElementSibling && vivo().nextElementSibling.tagName === 'BUTTON') ? vivo().nextElementSibling : btn; btn.textContent = '🎤 Dictar'; btn.classList.add('sec'); if (vozActiva && vozActiva[0] === r) vozActiva = null;
    pon(''); if (ta.value.trim() && !/[.!?]$/.test(ta.value.trim())) ta.value = ta.value.trim() + '.';
    ta.dispatchEvent(new Event('change', { bubbles: true })); };
  vozActiva = [r, btn]; btn.textContent = '⏹️ Parar'; btn.classList.remove('sec');
  try { r.start(); } catch (er) { vozActiva = null; toast('No se pudo usar el micrófono', 'err'); }
}
if (RecVoz) {
  new MutationObserver(() => {
    document.querySelectorAll('textarea[data-inf]:not([data-voz])').forEach(ta => {
      ta.dataset.voz = 1;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sec peq'; b.textContent = '🎤 Dictar'; b.style.margin = '4px 0 8px';
      b.onclick = () => dictar(ta, b); ta.after(b);
    });
  }).observe(document.body, { childList: true, subtree: true });
}

// ─── Anexo XV: cada monitor/a firma las evaluaciones en la app (una firma por alumno/a) y se guardan.
// Si después se cambia algo del informe, esa firma deja de valer y hay que volver a firmar.
// Dirección descarga los anexos ya firmados, por grupo o todos los del trimestre del tirón.
const xvInf = (gid, aid, tri) => ((((D.informes || {})[gid] || {})[aid] || {})['t' + tri]) || {};
function xvHash(inf, tri) {
  const s = JSON.stringify([tri, Object.keys(inf.e || {}).sort().map(k => k + '=' + inf.e[k]), [1, 2, 3, 4, 5].map(i => inf['q' + i] || ''), inf.mejora || '']);
  let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36);
}
const xvFirma = (gid, aid, tri) => { const i = xvInf(gid, aid, tri); return i.firma && i.firma.img && i.firma.h === xvHash(i, tri) ? i.firma.img : ''; };
const xvCompleto = (g, inf, tri) => { const S = saberes(g, tri); return Object.keys(inf.e || {}).length >= S[0].length + S[1].length && PREG_XV.every((_, k) => inf['q' + (k + 1)]); };
const xvAlumnos = gid => Object.entries((D.grupos[gid] || {}).alumnos || {}).sort((a, b) => (a[1].siglas || '').localeCompare(b[1].siglas || ''));
function xvEstado(gid, tri) {
  const g = D.grupos[gid] || {}, r = { total: 0, firm: 0, pend: [], incom: [] };
  xvAlumnos(gid).forEach(([aid, a]) => { r.total++; const inf = xvInf(gid, aid, tri);
    if (xvFirma(gid, aid, tri)) r.firm++; else if (xvCompleto(g, inf, tri)) r.pend.push([aid, a]); else r.incom.push([aid, a]); });
  return r;
}
// Páginas del Anexo XV de un grupo con la firma guardada de cada alumno/a
function xvPaginas(gid, tri) {
  const F = xvAlumnos(gid).map(([aid]) => xvFirma(gid, aid, tri)), PH = 'data:image/png;base64,FIRMAXV', _ab = abrirAnexo; let out = null;
  abrirAnexo = (t, p) => { out = p; }; _firmaTmp = PH;
  try { _docAnexoXV(gid, tri); } finally { _firmaTmp = ''; abrirAnexo = _ab; }
  if (!out) return null;
  return out.map((p, i) => { if (!(i % 2)) return p; const f = F[(i - 1) / 2];
    return f ? p.replace(PH, f) : p.replace('<img src="' + PH + '" style="height:46px"><br>', '').replace('class="firma" style="margin-top:6px"', 'class="firma" style="margin-top:40px"'); });
}
docAnexoXV = function (gid, tri) {
  const g = D.grupos[gid] || {}, E = xvEstado(gid, tri), falta = E.total - E.firm;
  if (falta && esMonitor() && !confirm('Faltan ' + falta + ' evaluaciones por firmar. ¿Descargar igualmente?')) return;
  const p = xvPaginas(gid, tri); if (!p) return;
  abrirAnexo(g.nombre + ' - Informe de evaluacion ' + tri + 'º trimestre', p);
  if (falta && !esMonitor()) toast('Ojo: ' + falta + ' de ' + E.total + ' informes aún sin firmar', 'err');
};

// Firmar: una detrás de otra, solo las que están completas y sin firmar
function xvFirmar(gid, tri) {
  const E = xvEstado(gid, tri), L = E.pend;
  if (!L.length) return toast(E.incom.length ? 'Primero completa las evaluaciones que faltan' : 'Ya están todas firmadas');
  let d = $('dlgFirmaXV2');
  if (!d) { d = document.createElement('dialog'); d.id = 'dlgFirmaXV2'; document.body.appendChild(d); }
  const paso = i => {
    const [aid, a] = L[i], inf = xvInf(gid, aid, tri), c = { C: 0, EP: 0, SI: 0 }; Object.values(inf.e || {}).forEach(v => { if (c[v] != null) c[v]++; });
    d.innerHTML = '<h2>✍️ Firmar evaluaciones · ' + tri + '.º trimestre</h2>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:4px"><b style="font-size:1.1rem">' + esc(nombreDe(gid, aid, a)) + '</b><span class="small muted">' + (i + 1) + ' de ' + L.length + '</span></div>' +
      '<div style="height:6px;background:var(--border);border-radius:9px;margin:8px 0"><div style="height:100%;width:' + Math.round(i / L.length * 100) + '%;background:#ea580c;border-radius:9px"></div></div>' +
      '<p class="small muted">Conseguido ' + c.C + ' · En proceso ' + c.EP + ' · Sin iniciar ' + c.SI + '. Firma en el recuadro y pulsa «Siguiente».</p>' +
      '<canvas width="560" height="170" style="width:100%;height:170px;border:2px dashed var(--border);border-radius:12px;background:#fff;touch-action:none"></canvas>' +
      '<div class="pie"><button class="btn sec" data-x="b">Borrar</button><button class="btn sec" data-x="c">Terminar luego</button><button class="btn" data-x="ok">' + (i < L.length - 1 ? 'Guardar y siguiente →' : '✔ Guardar firma') + '</button></div>';
    const cv = d.querySelector('canvas'), T = trazoBoli(cv);
    d.onclick = e => { const b = e.target.closest('[data-x]'); if (!b) return; const x = b.dataset.x;
      if (x === 'b') T.borrar();
      else if (x === 'c') { d.close(); render(); }
      else { if (!T.hay()) return toast('Firma primero en el recuadro', 'err');
        guardar('informes/' + gid + '/' + aid + '/t' + tri + '/firma', { img: firmaPng(cv), h: xvHash(xvInf(gid, aid, tri), tri), ts: Date.now(), por: PERFIL });
        if (i < L.length - 1) paso(i + 1); else { d.close(); render(); toast('✔ Evaluaciones firmadas'); } } };
  };
  if (!d.open) d.showModal(); paso(0);
}
document.addEventListener('click', e => { const t = e.target.closest('[data-xvfirmar]'); if (!t) return; xvFirmar(grupoSel, $('triInf') ? +$('triInf').value : trimestreActual()); });

// En la ficha de la monitora: aviso de color con el botón de firmar y estado de cada alumno/a
const _rInformeXV21 = rInformeXV;
rInformeXV = function (A, tri) {
  let h = _rInformeXV21(A, tri); if (!A.length) return h;
  const E = xvEstado(grupoSel, tri);
  let i = 0;
  h = h.replace(/<\/summary>/g, m => { const x = A[i++]; if (!x) return m; const f = xvFirma(grupoSel, x[0], tri);
    return (f ? ' <span style="color:#15803d;font-weight:700">· ✍️ firmada</span>' : xvCompleto(D.grupos[grupoSel], xvInf(grupoSel, x[0], tri), tri) ? ' <span style="color:#c2410c;font-weight:700">· ✍️ falta firmar</span>' : '') + m; });
  const todo = E.firm === E.total;
  const banner = todo
    ? '<div style="background:linear-gradient(135deg,#16a34a,#0d9488);color:#fff;border-radius:16px;padding:14px 16px;margin:12px 0"><b style="font-size:1.1rem">✔ Todas las evaluaciones están firmadas</b><br><span>No tienes que hacer nada más. Dirección las descarga ya firmadas.</span></div>'
    : '<div style="background:linear-gradient(135deg,#f97316,#e11d48);color:#fff;border-radius:16px;padding:14px 16px;margin:12px 0;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:220px"><b style="font-size:1.15rem">✍️ Tienes que firmar cada evaluación</b><br><span>Llevas ' + E.firm + ' de ' + E.total + ' firmadas.' + (E.incom.length ? ' Hay ' + E.incom.length + ' sin completar: complétalas y fírmalas.' : '') + ' Si cambias algo después de firmar, hay que volver a firmarla.</span></div>' +
      (E.pend.length ? '<button type="button" data-xvfirmar style="background:#fff;color:#c2410c;border:0;border-radius:12px;padding:12px 18px;font-weight:800;font-size:1.05rem;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.2)">✍️ Firmar ahora (' + E.pend.length + ')</button>' : '') + '</div>';
  const k = h.indexOf('<details'); h = k >= 0 ? h.slice(0, k) + banner + h.slice(k) : h + banner;
  return h.replace('class="btn" data-acc="anexoXV">📄 Descargar Anexo XV del', 'class="btn sec" data-acc="anexoXV">📄 Ver o descargar (opcional) el Anexo XV del');
};

// Dirección: todos los Anexos XV de un trimestre en un solo documento, con una hoja de color delante de cada grupo
const XV_COL = ['#e11d48', '#ea580c', '#16a34a', '#2563eb', '#7c3aed', '#0891b2'];
function xvTodos(tri) {
  const G = Object.entries(D.grupos || {}).filter(([gid]) => xvAlumnos(gid).length).sort((a, b) => ordGrupo(a[1]) - ordGrupo(b[1]) || (a[1].nombre || '').localeCompare(b[1].nombre || ''));
  if (!G.length) return toast('No hay grupos con alumnado', 'err');
  const y = startY(CURSO), pags = []; let falta = 0;
  G.forEach(([gid, g], n) => {
    const E = xvEstado(gid, tri), P = xvPaginas(gid, tri) || [], col = XV_COL[n % XV_COL.length], sin = E.total - E.firm; falta += sin;
    const noms = xvAlumnos(gid).filter(([aid]) => !xvFirma(gid, aid, tri)).map(([aid, a]) => esc(nombreDe(gid, aid, a)));
    pags.push('<div style="-webkit-print-color-adjust:exact;print-color-adjust:exact;background:' + col + ';color:#fff;border-radius:18px;padding:50px 30px;text-align:center;margin-top:30mm">' +
      '<div style="font-size:16pt">A partir de esta hoja vienen los Anexos XV de</div>' +
      '<div style="font-size:46pt;font-weight:800;margin:16px 0;letter-spacing:1px">' + esc((g.nombre || '').toUpperCase()) + '</div>' +
      '<div style="font-size:15pt">' + tri + '.º trimestre · curso ' + y + '/' + (y + 1) + '</div>' +
      '<div style="font-size:13pt;margin-top:18px">' + esc(g.docente || '') + ' · ' + E.total + ' alumnos/as · ' + E.firm + ' de ' + E.total + ' firmados</div>' +
      (sin ? '<div style="background:#fff;color:#b91c1c;border-radius:12px;padding:10px 14px;margin:22px auto 0;max-width:80%;font-size:11pt;font-weight:700">Sin firmar: ' + noms.join(', ') + '</div>' : '') + '</div>');
    pags.push(...P);
  });
  if (falta && !confirm('Faltan ' + falta + ' informes por firmar. ¿Generar el documento igualmente? (En la hoja de color de cada grupo verás cuáles faltan.)')) return;
  abrirAnexo('Anexos XV - todos los grupos - ' + tri + 'º trimestre', pags);
}
const _rAcomp21 = rAcomp;
rAcomp = function () {
  const h = _rAcomp21(); if (esMon()) return h;
  const G = Object.keys(D.grupos || {}).filter(gid => xvAlumnos(gid).length);
  if (!G.length) return h;
  const bot = [1, 2, 3].map(t => { let f = 0, n = 0; G.forEach(gid => { const E = xvEstado(gid, t); f += E.firm; n += E.total; });
    return '<button type="button" data-xvtodos="' + t + '" style="background:#fff;color:#6d28d9;border:0;border-radius:12px;padding:10px 16px;font-weight:800;cursor:pointer;margin:4px 6px 0 0;box-shadow:0 4px 12px rgba(0,0,0,.18)">📦 ' + t + '.º trimestre <span style="font-weight:600;color:' + (f === n ? '#15803d' : '#c2410c') + '">· ' + f + '/' + n + ' firmados</span></button>'; }).join('');
  return '<div class="card" style="background:linear-gradient(135deg,#6d28d9,#db2777);color:#fff;border:0"><b style="font-size:1.15rem">📦 Todas las evaluaciones (Anexo XV) de un trimestre</b><p style="margin:4px 0 8px;opacity:.95">Un solo documento con todos los grupos. Delante de cada curso va una hoja de color que avisa de que empieza ese curso.</p>' + bot + '</div>' + h;
};
document.addEventListener('click', e => { const t = e.target.closest('[data-xvtodos]'); if (t) xvTodos(+t.dataset.xvtodos); });
rFirmaMon = function () {
  limpiarFirmas();
  return '<div class="card"><div class="card-h"><h2>✍️ Firma</h2></div><p class="small muted">Las <b>hojas del mes</b> se firman sesión a sesión. Las <b>evaluaciones trimestrales</b> se firman con el botón naranja «Firmar ahora» del informe: una firma por alumno/a, y quedan guardadas para que dirección las descargue.</p></div>';
};

// ─── Modo sencillo (Manolo): lo mínimo y en grande. Las demás monitoras siguen igual ───
PERFILES.manolo.sencillo = true;
const sencillo = () => esMonitor() && !!(PERFILES[PERFIL] || {}).sencillo;
const BTN_XL = 'display:block;width:100%;font-size:1.6rem;font-weight:800;padding:22px 18px;border-radius:18px;border:0;color:#fff;cursor:pointer;box-shadow:0 6px 16px rgba(0,0,0,.18);margin:10px 0;';
// Asistencia: un solo botón grande que abre la tabla para marcar quién vino
const _rAsistencia19 = rAsistencia;
rAsistencia = function (g, selMes) {
  if (!sencillo()) return _rAsistencia19(g, selMes);
  const X = asisDe(grupoSel, mesResumen), mesN = MESES[+mesResumen.slice(5) - 1];
  return '<div class="card"><div class="card-h"><h2>✅ ' + esc(mesN.charAt(0).toUpperCase() + mesN.slice(1)) + '</h2>' + (selMes || '') + '</div>' +
    '<button type="button" data-acc9="editar" style="' + BTN_XL + 'background:linear-gradient(135deg,#16a34a,#0d9488)">✅ ASISTENCIA</button>' +
    '<p style="text-align:center;font-size:1.05rem;margin:4px 0 0">' + (X ? '✔ Asistencia guardada. Puedes cambiarla cuando quieras.' : 'Pulsa el botón y marca quién vino cada día.') + '</p></div>';
};
// Las sesiones dadas y las faltas salen de la asistencia (sin volver a marcar nombres)
function hojaDesdeAsis(gid, mes) {
  const g = D.grupos[gid], A = Object.entries(g.alumnos || {}), X = asisDe(gid, mes);
  const R = rellenoMon(gid, mes) || { dias: {} };
  diasPrevistos(g, mes).forEach(f => { if (!R.dias[f]) R.dias[f] = { dada: false, aus: [], obs: '' }; });
  if (X && X.doc) {
    (X.doc || []).forEach(d => { const f = mes + '-' + String(d).padStart(2, '0'); if (!R.dias[f]) R.dias[f] = { dada: false, aus: [], obs: '' }; });
    Object.keys(R.dias).forEach(f => { const x = R.dias[f], d = +f.slice(8); x.mano = false;
      x.dada = X.doc.includes(d); x.aus = x.dada ? A.filter(([aid]) => !((X.alu || {})[aid] || []).includes(d)).map(([aid]) => aid) : []; });
  }
  try { localStorage.setItem(FKEY(gid, mes), JSON.stringify(R)); } catch (e) { }
  return R;
}
function hojasSencillas(g) {
  const gid = grupoSel, mes = mesResumen, X = asisDe(gid, mes);
  if (!X) return '<div class="card"><h2>✍️ Firmar</h2><p style="font-size:1.1rem">Primero pulsa <b>✅ ASISTENCIA</b>.</p></div>';
  hojaDesdeAsis(gid, mes);
  const R = hojaConFirmas(gid, mes), F = Object.keys(R.dias).sort().filter(f => R.dias[f].dada), falta = F.filter(f => !(R.dias[f].fx && R.dias[f].fxii));
  return '<div class="card"><h2>✍️ Firmar cada sesión</h2>' +
    (F.length ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-top:8px">' + F.map(f => { const ok = R.dias[f].fx && R.dias[f].fxii, d = new Date(f + 'T12:00');
      return '<button type="button" data-fsen="' + f + '" style="font-size:1.25rem;font-weight:800;padding:18px 10px;border-radius:16px;cursor:pointer;border:3px solid ' + (ok ? '#16a34a;background:#dcfce7;color:#166534' : '#ea580c;background:#fff7ed;color:#9a3412') + '">' + (ok ? '✔ ' : '✍️ ') + DSEM[d.getDay()] + ' ' + d.getDate() + '</button>'; }).join('') + '</div>' +
      (falta.length ? '<p style="font-size:1.05rem;color:#9a3412;margin-top:10px">Pulsa cada día naranja y firma (dos firmas por día).</p>'
        : '<p style="font-size:1.1rem;color:#166534;font-weight:700;margin-top:10px">✔ Todas las sesiones firmadas.</p><button type="button" id="envSen" style="' + BTN_XL + 'background:#25d366">📲 ENVIAR A VÍCTOR</button>')
      : '<p style="font-size:1.1rem">Este mes no hay sesiones dadas en la asistencia.</p>') + '</div>';
}
const _rHojasMon19 = rHojasMon;
rHojasMon = (g, A, selMes) => sencillo() ? rAsistencia(g, selMes) + hojasSencillas(g) : _rHojasMon19(g, A, selMes);
document.addEventListener('click', e => {
  const b = e.target.closest('[data-fsen]'); if (b) { firmarSesion(grupoSel, mesResumen, b.dataset.fsen, render); return; }
  const env = e.target.closest('#envSen'); if (env && !env.onclick) enviarAnexosMon(env);
});
// Fuera lo que no necesita: programación (se la da dirección) y la tarjeta de explicación de la firma
const _rProgEquipo19 = rProgEquipo; rProgEquipo = g => sencillo() ? '' : _rProgEquipo19(g);
const _rFirmaMon19 = rFirmaMon; rFirmaMon = () => sencillo() ? '' : _rFirmaMon19();
const _rAcomp19s = rAcomp;
rAcomp = function () {
  const h = _rAcomp19s(); if (!sencillo()) return h;
  return h.replace(/<div class="aviso verde"><b>Cómo se usa:<\/b> de arriba abajo:[\s\S]*?<\/div>/, '<div class="aviso verde" style="font-size:1.1rem;line-height:1.6"><b>1)</b> Pulsa <b>✅ ASISTENCIA</b> y marca quién vino.<br><b>2)</b> <b>Firma</b> cada día.<br><b>3)</b> Al final del trimestre, rellena y firma las evaluaciones.</div>')
    .replace(/<p class="small muted">Recuerda: 2 sesiones[\s\S]*?<\/p>/, '');
};

// ─── Hojas del mes fáciles también para Nuria y Sandra: los días salen de la asistencia y se firma cada día en grande ───
['manolo', 'nuria', 'sandra'].forEach(p => { if (PERFILES[p]) PERFILES[p].hojasFacil = true; });
const hojasFacil = () => esMonitor() && !!(PERFILES[PERFIL] || {}).hojasFacil;
const _hojasSencillas19 = hojasSencillas;
hojasSencillas = function (g, selMes) {
  let h = _hojasSencillas19(g);
  if (!sencillo()) h = h.replace('Primero pulsa <b>✅ ASISTENCIA</b>.', 'Primero hay que guardar la <b>asistencia del mes</b>.');
  if (selMes) h = h.replace(/<h2>(✍️ Firmar[^<]*)<\/h2>/, '<div class="card-h"><h2>$1</h2>' + selMes + '</div>');
  return h;
};
rHojasMon = (g, A, selMes) => {
  if (sencillo()) return rAsistencia(g, selMes) + hojasSencillas(g);
  if (!hojasFacil()) return _rHojasMon19(g, A, selMes);
  const asis = (PERFILES[PERFIL] || {}).asis;
  return asis ? hojasSencillas(g, selMes) : rAsistencia(g, selMes) + hojasSencillas(g);
};
// Nuria y Sandra conservan la opción manual (en papel); Manolo no
const _hojasSencillas19b = hojasSencillas;
hojasSencillas = function (g, selMes) {
  const h = _hojasSencillas19b(g, selMes); if (sencillo()) return h;
  return h + '<div class="card"><b>🖨️ Manual (en papel)</b><p class="small muted">Si lo prefieres, imprime o fotocopia los anexos, rellénalos a mano (días, horas y faltas), fírmalos y entrégaselos a Víctor.</p><button class="btn sec peq" data-acc="xPrev">Anexo X</button> <button class="btn sec peq" data-acc="xiiBlanco">Anexo XII</button> <button class="btn sec peq" data-acc="xiiiBlanco">Anexo XIII</button></div>';
};
// ─── Las firmas de cada sesión también se leen de la nube (lo subido por la monitora), así no se pierden
// al cambiar de dispositivo ni al recalcular los días desde la asistencia; y al subir nunca se borran las de la nube ───
const hojaNube19 = (gid, mes) => (((((D.informes || {})[gid] || {})._hoja || {})[mes]) || {}).dias || {};
const _hojaConFirmas19 = hojaConFirmas;
hojaConFirmas = function (gid, mes, R) {
  const H = _hojaConFirmas19(gid, mes, R), N = hojaNube19(gid, mes);
  Object.entries(N).forEach(([f, n]) => { if (!n) return; const x = H.dias[f] = H.dias[f] || { dada: true, aus: (n.aus || []).slice(), obs: n.obs || '' };
    if (!x.fx && n.fx) x.fx = n.fx; if (!x.fxii && n.fxii) x.fxii = n.fxii; if ((x.fx || x.fxii) && !x.dada) { x.dada = true; x.aus = x.aus && x.aus.length ? x.aus : (n.aus || []).slice(); } });
  return H;
};
const _hojaDesdeAsis19 = hojaDesdeAsis;
hojaDesdeAsis = function (gid, mes) {
  const antes = rellenoMon(gid, mes), Fi = firmasDe(gid, mes), N = hojaNube19(gid, mes);
  const R = _hojaDesdeAsis19(gid, mes);
  // Un día ya firmado no se quita aunque no esté en la asistencia: se queda como estaba
  Object.keys(Object.assign({}, Fi, N)).forEach(f => { const firmado = (Fi[f] && (Fi[f].fx || Fi[f].fxii)) || (N[f] && (N[f].fx || N[f].fxii)); if (!firmado) return;
    const x = R.dias[f] = R.dias[f] || { dada: true, aus: [], obs: '' };
    if (!x.dada) { const a = antes && antes.dias && antes.dias[f]; x.dada = true; x.aus = (a && a.aus) || (N[f] && N[f].aus) || []; } });
  try { localStorage.setItem(FKEY(gid, mes), JSON.stringify(R)); } catch (e) { }
  return R;
};
const _hojasSencillas19c = hojasSencillas;
hojasSencillas = (g, selMes) => _hojasSencillas19c(g, selMes).replace('✍️ Firmar cada sesión</h2>', '✍️ Firmar cada sesión · Anexos X y XII</h2>');
// Las firmas suben solas a la nube: sin botón de enviar, solo el aviso de que dirección ya lo ve
const _hojasSencillas19d = hojasSencillas;
hojasSencillas = (g, selMes) => _hojasSencillas19d(g, selMes).replace(/<p style="font-size:1\.1rem;color:#166534;font-weight:700;margin-top:10px">✔ Todas las sesiones firmadas\.<\/p><button type="button" id="envSen"[^>]*>[^<]*<\/button>/,
  '<div style="background:linear-gradient(135deg,#16a34a,#0d9488);color:#fff;border-radius:16px;padding:14px 16px;margin-top:12px;font-size:1.15rem"><b>✔ Todas las sesiones firmadas.</b><br>Víctor ya puede verlas en la app. No tienes que enviar nada.</div>');
// Cuarto es de Nuria: ella pasa su asistencia. Sandra solo Tercero y Quinto
PERFILES.sandra.asis = ['Tercero', 'Quinto'];
