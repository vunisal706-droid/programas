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
