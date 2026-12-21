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
