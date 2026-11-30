// ─── Asistencia del mes en formato Séneca (días separados por comas, sin espacios) ───
// Nube: informes/<grupo>/_asis/<aaaa-mm> = { doc: [días], alu: { aid: [días] }, por, ts }  (solo ids y números de día, sin nombres)
const asisDe = (gid, mes) => ((((D.informes || {})[gid] || {})._asis || {})[mes]) || null;
const fmtSen = L => (L || []).slice().sort((a, b) => a - b).map(d => String(d).padStart(2, '0')).join(',');   // Séneca exige dos cifras (03,05…): sin el cero da error al guardar
const previstosHastaHoy = (g, mes) => diasPrevistos(g, mes).filter(f => f <= hoyIso()).map(f => +f.slice(8));
PERFILES.sandra.asis = ['Tercero', 'Cuarto', 'Quinto'];   // Sandra pasa la asistencia de estos tres grupos
const puedeAsis = g => !esMon() || g.monitor === PERFIL || ((PERFILES[PERFIL] || {}).asis || []).includes(g.nombre);

function rAsistencia(g, selMes) {
  const gid = grupoSel, mes = mesResumen, A = Object.entries(g.alumnos || {}).sort((a, b) => (a[1].siglas || '').localeCompare(b[1].siglas || ''));
  const X = asisDe(gid, mes), prev = previstosHastaHoy(g, mes), mesN = MESES[+mes.slice(5) - 1];
  const editable = puedeAsis(g), coord = !esMon();
  let h = '<div class="card" style="border-left:5px solid var(--ok)"><div class="card-h"><h2>✅ Asistencia de ' + esc(mesN) + '</h2>' + (selMes || '') + '</div>';
  h += '<p class="small">Días previstos hasta hoy: <b>' + (fmtSen(prev) || '—') + '</b></p>';
  if (editable) h += '<div style="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0">' +
    '<button class="btn" data-acc9="todo"' + (prev.length ? '' : ' disabled') + ' style="font-size:1rem;padding:12px 16px">✅ Todos los días previstos: vino el monitor/a y todo el alumnado</button>' +
    '<button class="btn sec" data-acc9="editar">✏️ Editar (alguien faltó)</button></div>';
  if (!X) return h + '<p class="small muted">Todavía no hay asistencia guardada este mes.</p></div>';
  const fila = (nom, L) => { const t = fmtSen(L); return '<tr><td>' + esc(nom) + '</td><td><b style="font-size:1.05rem;letter-spacing:.5px">' + (t || '<span class="muted">ninguno</span>') + '</b></td><td>' + (t ? '<button class="btn sec peq" data-copiar9="' + t + '">📋 Copiar</button>' : '') + '</td></tr>'; };
  h += '<p class="small muted" style="margin-top:6px">Guardado' + (X.por && PERFILES[X.por] ? ' por ' + esc(PERFILES[X.por].nombre) : '') + '. ' + (coord ? 'Copia cada línea y pégala tal cual en Séneca.' : '') + '</p>';
  h += '<div class="tabla"><table><tr><th>' + (coord ? 'En Séneca' : 'Quién') + '</th><th>Días</th><th></th></tr>' +
    fila('Asistencia del empleado/a · ' + (g.docente || 'monitor/a'), X.doc) +
    A.map(([aid, a]) => fila(nombreDe(gid, aid, a), (X.alu || {})[aid])).join('') + '</table></div>';
  if (coord) {
    const todos = A.length && A.every(([aid]) => fmtSen((X.alu || {})[aid]) === fmtSen(X.doc));
    h += todos ? '<div class="aviso verde">Vino todo el alumnado los mismos días que el monitor/a: en «Usos del servicio» pega <b>' + fmtSen(X.doc) + '</b> y pulsa «Aplicar a todos/as los/as alumnos/as de esta página».</div>'
      : '<div class="aviso">Hay alumnos/as con faltas: pega a cada uno su línea en «Usos del servicio».</div>';
    h += '<div style="margin-top:8px"><b>Del tirón:</b> ' + botonesCopia(g, X) + '</div>' + bloqueMarcAsis();
  }
  return h + '</div>';
}

function guardarAsis(gid, mes, doc, alu) {
  guardar('informes/' + gid + '/_asis/' + mes, { doc: doc.slice().sort((a, b) => a - b), alu, por: PERFIL, ts: Date.now() });
}
function asisTodo(gid) {
  gid = gid || grupoSel; const g = D.grupos[gid], prev = previstosHastaHoy(g, mesResumen); if (!prev.length) return toast('No hay días previstos todavía este mes', 'err');
  const alu = {}; Object.keys(g.alumnos || {}).forEach(aid => alu[aid] = prev.slice());
  guardarAsis(gid, mesResumen, prev, alu); toast(g.nombre + ': asistencia guardada (' + fmtSen(prev) + ')'); render();
}
function asisEditar(gid) {
  gid = gid || grupoSel; const g = D.grupos[gid], mes = mesResumen, X = asisDe(gid, mes);
  const A = Object.entries(g.alumnos || {}).sort((a, b) => (a[1].siglas || '').localeCompare(b[1].siglas || ''));
  const prev = diasPrevistos(g, mes).map(f => +f.slice(8));
  const dias = [...new Set(prev.concat(X ? X.doc || [] : []).concat(X ? [].concat(...Object.values(X.alu || {})) : []))].sort((a, b) => a - b);
  const hoyD = hoyIso().startsWith(mes) ? +hoyIso().slice(8) : 99;
  const marcado = (L, d) => X ? (L || []).includes(d) : (prev.includes(d) && d <= hoyD);
  const filas = [['doc', '🧑‍🏫 ' + (g.docente || 'Monitor/a'), X ? X.doc : null]].concat(A.map(([aid, a]) => [aid, nombreDe(gid, aid, a), X ? (X.alu || {})[aid] : null]));
  $('dlgIn').innerHTML = '<h2>✏️ Asistencia · ' + esc(g.nombre) + ' · ' + esc(MESES[+mes.slice(5) - 1]) + '</h2><p class="small muted">Quita la marca a quien faltó ese día. Toca el número de un día para marcarlo o quitarlo a todos.</p>' +
    '<div class="tabla"><table><tr><th></th>' + dias.map(d => '<th><button type="button" class="chip" data-col="' + d + '" style="padding:2px 8px">' + d + '</button></th>').join('') + '</tr>' +
    filas.map(([k, nom, L]) => '<tr><td style="white-space:nowrap"><b>' + esc(nom) + '</b></td>' + dias.map(d => '<td class="c"><input type="checkbox" data-as="' + k + '|' + d + '"' + (marcado(L, d) ? ' checked' : '') + ' style="width:20px;height:20px"></td>').join('') + '</tr>').join('') + '</table></div>' +
    '<div class="pie"><button class="btn sec" id="asC">Cancelar</button><button class="btn" id="asOk">Guardar asistencia</button></div>';
  $('dlg').showModal();
  $('dlgIn').onclick = e => { const c = e.target.closest('[data-col]'); if (!c) return; const bx = [...$('dlgIn').querySelectorAll('[data-as$="|' + c.dataset.col + '"]')], v = !bx.every(x => x.checked); bx.forEach(x => x.checked = v); };
  $('asC').onclick = () => $('dlg').close();
  $('asOk').onclick = () => {
    const doc = [], alu = {}; A.forEach(([aid]) => alu[aid] = []);
    $('dlgIn').querySelectorAll('[data-as]').forEach(x => { if (!x.checked) return; const [k, d] = x.dataset.as.split('|'); (k === 'doc' ? doc : alu[k]).push(+d); });
    guardarAsis(gid, mes, doc, alu); $('dlg').close(); toast('Asistencia guardada'); render();
  };
}

// Monitores: arriba de sus hojas del mes · Coordinación: arriba de «Sesiones dadas»
const _rHojasMon9 = rHojasMon; rHojasMon = (g, A, selMes) => ((PERFILES[PERFIL] || {}).asis ? '' : rAsistencia(g, selMes)) + _rHojasMon9(g, A, selMes);
const _rSesiones9 = rSesiones; rSesiones = (g, selMes) => rAsistencia(g, selMes) + _rSesiones9(g, selMes);

document.addEventListener('click', e => {
  const c = e.target.closest('[data-copiar9]');
  if (c) { const t = c.dataset.copiar9 === '__MARC__' ? codigoMarcAsis() : c.dataset.copiar9 === '__MARCAPT__' ? codigoMarcApt() : c.dataset.copiar9, msg = c.dataset.msg;
    if (!t.trim()) { toast('No hay días del alumnado guardados este mes en este grupo. Pulsa ✏️ Editar, marca los días y pulsa «Guardar asistencia».', 'err'); return; } (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast(msg || (t.startsWith('javascript:') ? 'Código copiado' : 'Copiado: ' + t))).catch(() => toast('No se pudo copiar: selecciona y copia ' + t, 'err')); return; }
  const b = e.target.closest('[data-acc9]'); if (!b) return;
  ({ todo: asisTodo, editar: asisEditar }[b.dataset.acc9] || (() => { }))(b.dataset.gid);
});

// Tarjeta con todos los grupos de los que pasa asistencia (Sandra: Tercero, Cuarto y Quinto)
const _rAcomp9 = rAcomp;
rAcomp = function () {
  const html = _rAcomp9(), L = (PERFILES[PERFIL] || {}).asis;
  if (!L || !esMon()) return html;
  mesResumen = mesResumen || hoyIso().slice(0, 7);
  const G = L.map(n => Object.entries(D.grupos || {}).find(([, g]) => g.nombre === n)).filter(Boolean);
  if (!G.length) return html;
  const mes = mesResumen, mesN = MESES[+mes.slice(5) - 1];
  const selM = '<select id="mesAsis9" style="width:auto">' + mesesProg().map(m => '<option value="' + m + '"' + (m === mes ? ' selected' : '') + '>' + MESES[+m.slice(5) - 1] + ' ' + m.slice(0, 4) + '</option>').join('') + '</select>';
  const card = '<div class="card" style="border-left:5px solid var(--ok)"><div class="card-h"><h2>✅ Asistencia de ' + esc(mesN) + ' · tus grupos</h2>' + selM + '</div>' +
    '<p class="small muted">Si viniste tú y todo el alumnado todos los días previstos, pulsa el botón verde de ese grupo. Si alguien faltó, «Editar».</p>' +
    '<div style="display:grid;gap:10px;margin-top:8px">' + G.map(([gid, g]) => {
      const X = asisDe(gid, mes), prev = previstosHastaHoy(g, mes), A = Object.keys(g.alumnos || {});
      const faltas = X ? A.filter(aid => fmtSen((X.alu || {})[aid]) !== fmtSen(X.doc)).length : 0;
      return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:10px 12px;border:2px solid var(--border);border-radius:14px;background:' + (X ? 'var(--ok-soft)' : '#fff') + '">' +
        '<div style="flex:1;min-width:170px"><b style="font-size:1.05rem">' + esc(g.nombre) + '</b><br><span class="small ' + (X ? '' : 'muted') + '">' + (X ? '✔ Guardada: ' + (fmtSen(X.doc) || 'ningún día') + (faltas ? ' · ' + faltas + ' con faltas' : ' · todos vinieron') : 'Sin guardar · previstos: ' + (fmtSen(prev) || '—')) + '</span></div>' +
        '<button class="btn" data-acc9="todo" data-gid="' + gid + '"' + (prev.length ? '' : ' disabled') + '>✅ Todos los días</button>' +
        '<button class="btn sec" data-acc9="editar" data-gid="' + gid + '">✏️ Editar</button>' + (X ? '<div style="flex-basis:100%">' + botonesCopia(g, X) + '</div>' : '') + '</div>';
    }).join('') + '</div>' + bloqueMarcAsis() + '</div>';
  // la colocamos justo después de la tarjeta de cabecera
  const fin = html.indexOf('<div class="card"', html.indexOf('PROA Andalucía · Acompañamiento'));
  return fin > 0 ? html.slice(0, fin) + card + html.slice(fin) : card + html;
};

document.addEventListener('change', e => { if (e.target.id === 'mesAsis9') { mesResumen = e.target.value; render(); } });

// ─── Favorito «Pegar asistencia en Séneca» (Usos del servicio) ───
// Alumnado: líneas «SIGLAS<TAB>días» → busca a cada alumno/a por sus siglas en la tabla de Séneca.
// Monitor/a: una sola línea «27,29» → casilla «Periodo de asistencia» del empleado/a.
function _marcAsis() {(async () => {
  const ds = [document]; document.querySelectorAll('iframe,frame').forEach(f => { try { if (f.contentDocument) ds.push(f.contentDocument); } catch (e) { } });
  const doc = ds.find(d => d.querySelector('input[id^="PERIODO_"]'));
  if (!doc) { alert('Abre antes en Séneca el grupo → «Usos del servicio» y elige el mes.'); return; }
  const P = ['de', 'del', 'la', 'las', 'los', 'y', 'da', 'di'];
  const norm = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const sig = t => { const [ap, no] = t.split(',').map(x => (x || '').trim()); return (no + ' ' + ap).split(/\s+/).filter(p => p && !P.includes(p.toLowerCase())).map(p => p[0]).join(''); };
  const put = (e, v) => { e.focus(); e.value = v; ['input', 'change', 'keyup', 'blur'].forEach(x => e.dispatchEvent(new Event(x, { bubbles: true }))); };
  const run = t => {
    const L = String(t || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    if (!L.length) { alert('El portapapeles está vacío. Pulsa antes «Copiar» en Programas del cole.'); return; }
    if (L.length === 1 && /^[\d,\s]+$/.test(L[0])) {
      const e = doc.getElementById('PERIODO_EMPLEADO_1'); if (!e) { alert('No encuentro la casilla del empleado/a.'); return; }
      put(e, L[0].replace(/\s/g, '')); alert('Asistencia del empleado/a pegada: ' + L[0].replace(/\s/g, '') + '\n\nRevisa y pulsa Guardar.'); return;
    }
    const M = {}; L.forEach(l => { const m = l.split('\t'); if (m.length > 1) M[norm(m[0])] = m[1].replace(/\s/g, ''); });
    const filas = [...doc.querySelectorAll('input[id^="PERIODO_"]')].filter(e => !/EMPLEADO/.test(e.id));
    let n = 0; const sin = [];
    const K = Object.keys(M).sort((x, y) => y.length - x.length);   // primero los nombres más largos
    filas.forEach(e => {
      const tr = e.closest('tr') || e.parentElement.parentElement, txt = (tr.textContent || '').replace(/\s+/g, ' ').trim();
      // Séneca pone el curso pegado al nombre («Tres Años INF3», «1º E.P.»…): se compara por el principio
      const nom = txt.replace(/\s+(Tres|Cuatro|Cinco|Seis)\s+A[ñn]os.*$/i, '').replace(/\s+\d.*$/, '').trim(), tn = norm(txt);
      const k = K.find(x => x.length > 4 && tn.startsWith(x)) || (M[norm(sig(nom))] !== undefined ? norm(sig(nom)) : null);
      if (k) { put(e, M[k]); n++; } else sin.push(nom);
    });
    alert(n + ' de ' + filas.length + ' alumnos/as rellenados.' + (sin.length ? '\n\nSin dato en la app: ' + sin.join('; ') : '') + '\n\nRevisa y pulsa Guardar.');
  };
  try { run(await navigator.clipboard.readText()); }
  catch (e) {
    const a = doc.createElement('textarea'); a.placeholder = 'El navegador no deja leer el portapapeles. Pega aquí con Ctrl+V';
    a.style.cssText = 'position:fixed;top:20%;left:20%;width:60%;height:40%;z-index:2147483647;font-size:16px;padding:12px;border:4px solid #1f9d55;border-radius:12px';
    doc.body.appendChild(a); a.focus(); a.addEventListener('paste', () => setTimeout(() => { const v = a.value; a.remove(); run(v); }, 0));
  }
})();}
const codigoMarcAsis = () => 'javascript:' + encodeURIComponent('(' + _marcAsis.toString() + ')()');
function bloqueMarcAsis() {
  const href = codigoMarcAsis().replace(/"/g, '&quot;');
  return '<details style="background:#f0faf4;border:2px dashed #9fd8b5;border-radius:12px;padding:10px 14px;margin-top:10px"><summary style="cursor:pointer;font-weight:800">📌 Favorito «Pegar asistencia en Séneca»: rellena todas las casillas de golpe</summary>' +
    '<div class="small" style="line-height:1.6;margin-top:8px"><b>Instalar (una vez en cada ordenador):</b> muestra la barra de favoritos con <b>Ctrl+Mayús+B</b> y <b>arrastra</b> este botón hasta ella:' +
    '<div style="text-align:center;margin:10px 0"><a href="' + href + '" onclick="event.preventDefault();toast(\'Arrástralo a la barra de favoritos, no lo pulses aquí\',\'err\')" style="display:inline-block;background:#1f9d55;color:#fff;text-decoration:none;font-weight:800;padding:10px 18px;border-radius:12px;cursor:grab">📋 Pegar asistencia en Séneca</a></div>' +
    '¿No te deja arrastrar? <button class="btn sec peq" data-copiar9="__MARC__">Copiar código</button> y en Séneca: <b>Ctrl+D</b> → nombre «Pegar asistencia en Séneca» → <b>Más…</b> → pega el código en la URL → Guardar.' +
    '<p style="margin-top:6px"><b>Usar:</b> en Séneca abre el grupo → <b>Usos del servicio</b> → elige el mes. Aquí pulsa <b>📋 Copiar alumnado</b> y en Séneca pulsa el favorito: se rellenan todos. Después <b>📋 Copiar profesor/a</b> y otra vez el favorito: se rellena la asistencia del empleado/a. Revisa y guarda.</p></div></details>';
}
const txtAlumnado = (g, X) => Object.entries(g.alumnos || {}).filter(([aid]) => fmtSen((X.alu || {})[aid])).map(([aid, a]) => a.siglas + '\t' + fmtSen(X.alu[aid])).join('\n');
const botonesCopia = (g, X) => X ? '<button class="btn sec peq" data-copiar9="' + esc(txtAlumnado(g, X)) + '" data-msg="Alumnado copiado: pulsa el favorito en Séneca">📋 Copiar alumnado</button> <button class="btn sec peq" data-copiar9="' + fmtSen(X.doc) + '" data-msg="Profesor/a copiado: pulsa el favorito en Séneca">📋 Copiar profesor/a</button>' : '';

// ─── Favorito «Pegar comedor/aula matinal en Séneca» (Plan de Apertura · Usos del servicio) ───
// Lista «Nombre<TAB>días» → rellena a cada alumno/a. Una sola línea de días → la pone en la casilla pinchada o, si no hay ninguna, a todo el alumnado de la página.
function _marcApt() {(async () => {
  const ds = [document]; document.querySelectorAll('iframe,frame').forEach(f => { try { if (f.contentDocument) ds.push(f.contentDocument); } catch (e) { } });
  const doc = ds.find(d => d.querySelector('input[id^="PERIODO_"]'));
  if (!doc) { alert('Abre antes en Séneca el comedor o el aula matinal → «Usos del servicio» y elige el mes.'); return; }
  const P = ['de', 'del', 'la', 'las', 'los', 'y', 'da', 'di'];
  const norm = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const sig = t => { const [ap, no] = t.split(',').map(x => (x || '').trim()); return (no + ' ' + ap).split(/\s+/).filter(p => p && !P.includes(p.toLowerCase())).map(p => p[0]).join(''); };
  const put = (e, v) => { e.focus(); e.value = v; ['input', 'change', 'keyup', 'blur'].forEach(x => e.dispatchEvent(new Event(x, { bubbles: true }))); };
  const filas = [...doc.querySelectorAll('input[id^="PERIODO_"]')].filter(e => !/EMPLEADO/.test(e.id));
  const run = t => {
    const L = String(t || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    if (!L.length) { alert('El portapapeles está vacío. Pulsa antes «Copiar alumnado» en Programas del cole.'); return; }
    if (L.length === 1 && /^[\d,\s-]+$/.test(L[0])) {
      const v = L[0].replace(/\s/g, ''), act = doc.activeElement;
      if (act && filas.includes(act)) { put(act, v); alert('Días pegados en esa casilla: ' + v + '\n\nRevisa y pulsa Guardar.'); return; }
      if (!confirm('Has copiado solo días (' + v + ').\n\n¿Los pongo a TODO el alumnado de esta página (' + filas.length + ')?')) return;
      filas.forEach(e => put(e, v)); alert(filas.length + ' alumnos/as rellenados con ' + v + '.\n\nRevisa y pulsa Guardar.'); return;
    }
    const M = {}; L.forEach(l => { const m = l.split('\t'); if (m.length > 1) M[norm(m[0])] = m[1].replace(/\s/g, ''); });
    const K = Object.keys(M).sort((x, y) => y.length - x.length), usadas = new Set();
    let n = 0; const sin = [];
    filas.forEach(e => {
      const tr = e.closest('tr') || e.parentElement.parentElement, txt = (tr.textContent || '').replace(/\s+/g, ' ').trim();
      const nom = txt.replace(/\s+(Tres|Cuatro|Cinco|Seis)\s+A[ñn]os.*$/i, '').replace(/\s+\d.*$/, '').trim(), tn = norm(txt);
      const k = K.find(x => x.length > 4 && tn.startsWith(x)) || (M[norm(sig(nom))] !== undefined ? norm(sig(nom)) : null);
      if (k) { put(e, M[k]); usadas.add(k); n++; } else sin.push(nom);
    });
    const fuera = L.map(l => l.split('\t')[0]).filter(x => !usadas.has(norm(x)));
    alert(n + ' de ' + filas.length + ' alumnos/as de esta página rellenados.' + (sin.length ? '\n\nSin usos en la app: ' + sin.join('; ') : '') + (fuera.length ? '\n\nNo están en esta página (si Séneca tiene más páginas, pasa a la siguiente y pulsa otra vez el favorito): ' + fuera.join('; ') : '') + '\n\nRevisa y pulsa Guardar.');
  };
  try { run(await navigator.clipboard.readText()); }
  catch (e) {
    const a = doc.createElement('textarea'); a.placeholder = 'El navegador no deja leer el portapapeles. Pega aquí con Ctrl+V';
    a.style.cssText = 'position:fixed;top:20%;left:20%;width:60%;height:40%;z-index:2147483647;font-size:16px;padding:12px;border:4px solid #1f9d55;border-radius:12px';
    doc.body.appendChild(a); a.focus(); a.addEventListener('paste', () => setTimeout(() => { const v = a.value; a.remove(); run(v); }, 0));
  }
})();}
const codigoMarcApt = () => 'javascript:' + encodeURIComponent('(' + _marcApt.toString() + ')()');
function bloqueMarcApt() {
  const href = codigoMarcApt().replace(/"/g, '&quot;');
  return '<details style="background:#fff7ed;border:2px dashed #f5b97a;border-radius:12px;padding:10px 14px;margin-top:10px"><summary style="cursor:pointer;font-weight:800">📌 Favorito «Pegar comedor/aula matinal en Séneca»</summary>' +
    '<div class="small" style="line-height:1.6;margin-top:8px"><b>Instalar (una vez en cada ordenador):</b> muestra la barra de favoritos con <b>Ctrl+Mayús+B</b> y <b>arrastra</b> este botón hasta ella. Es distinto del del acompañamiento:' +
    '<div style="text-align:center;margin:10px 0"><a href="' + href + '" onclick="event.preventDefault();toast(\'Arrástralo a la barra de favoritos, no lo pulses aquí\',\'err\')" style="display:inline-block;background:#c2410c;color:#fff;text-decoration:none;font-weight:800;padding:10px 18px;border-radius:12px;cursor:grab">🍽️ Pegar comedor/aula matinal en Séneca</a></div>' +
    '¿No te deja arrastrar? <button class="btn sec peq" data-copiar9="__MARCAPT__">Copiar código</button> y en Séneca: <b>Ctrl+D</b> → nombre «Pegar comedor/aula matinal en Séneca» → <b>Más…</b> → pega el código en la URL → Guardar.' +
    '<p style="margin-top:6px"><b>Usar:</b> en Séneca abre comedor o aula matinal → <b>Usos del servicio</b> → elige el mes. Aquí pulsa <b>📋 Copiar alumnado</b> y en Séneca pulsa el favorito: se rellenan todos. Si Séneca reparte el alumnado en varias páginas, pasa de página y pulsa otra vez el favorito. Revisa y guarda.</p></div></details>';
}
