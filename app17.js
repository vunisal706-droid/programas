// ─── Anexos X y XII de TODOS los cursos de un mes en un solo PDF (coordinación) ───
// Por cada grupo: si la monitora firmó la hoja del mes en su móvil, salen sus anexos firmados;
// si no (p. ej. Sexto), salen con las sesiones y faltas guardadas en la app, para firmar a mano.
'use strict';
(function () {
  let mesTodos = null, elegido = false, fechaTodos = hoyIso();
  const hojaNube = (gid, mes) => ((((D.informes || {})[gid] || {})._hoja || {})[mes]) || null;
  const ordenados = () => Object.entries(D.grupos || {}).sort((a, b) => ordGrupo(a[1]) - ordGrupo(b[1]) || (a[1].nombre || '').localeCompare(b[1].nombre || ''));
  const sesionesMes = (gid, mes) => Object.entries((D.sesiones || {})[gid] || {}).filter(([f, x]) => f.startsWith(mes) && x.impartida).length;
  const bajar = (blob, nombre) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };

  // Pone la fecha elegida en «En Santa Fe, a …» del documento que se acaba de generar
  const conFecha = fn => () => {
    fn();
    if (!fechaTodos) return;
    const w = window.open(); if (!w || !w.document) return;
    w.document.querySelectorAll('.pag p').forEach(p => { if (/^\s*En\s+Santa Fe,\s*a/.test(p.textContent)) p.innerHTML = 'En Santa Fe, a ' + esc(fLarga(fechaTodos)) + '.'; });
  };

  function documentos(mes) {
    const fns = [], incl = [], fuera = [];
    ordenados().forEach(([gid, g]) => {
      const h = hojaNube(gid, mes);
      if (h && Object.keys(h.dias || {}).length) {
        const R = () => { const dias = JSON.parse(JSON.stringify(h.dias || {})); Object.values(dias).forEach(x => { x.aus = x.aus || []; }); return { dias, firma: '' }; };   // la nube no guarda listas vacías
        fns.push(conFecha(() => _docXFirmado(gid, mes, R())), conFecha(() => _docXIIFirmado(gid, mes, R())));
        incl.push(g.nombre);
      } else if (sesionesMes(gid, mes)) {
        fns.push(conFecha(() => docAnexoX(gid, mes)), conFecha(() => docAnexoXII(gid, mes)));
        incl.push(g.nombre);
      } else fuera.push(g.nombre);
    });
    return { fns, incl, fuera };
  }

  function tarjeta() {
    const meses = mesesProg();
    if (!elegido || !meses.includes(mesTodos)) {   // por defecto, el último mes con sesiones guardadas hasta hoy
      const hasta = meses.filter(m => m <= hoyIso().slice(0, 7));
      mesTodos = hasta.slice().reverse().find(m => documentos(m).incl.length) || hasta[hasta.length - 1] || meses[0];
    }
    const { incl, fuera } = documentos(mesTodos);
    const sel = '<select id="mesTodos17" style="width:auto;font-weight:700">' + meses.map(m => '<option value="' + m + '"' + (m === mesTodos ? ' selected' : '') + '>' + MESES[+m.slice(5) - 1] + ' ' + m.slice(0, 4) + '</option>').join('') + '</select>';
    return '<div class="card" style="border:0;background:linear-gradient(135deg,#fff7ed 0%,#fdf2f8 50%,#eff6ff 100%);box-shadow:0 4px 18px rgba(236,72,153,.15)">' +
      '<div class="card-h"><h2>🖨️ Anexos X y XII de todos los cursos</h2></div>' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:6px 0 10px">' +
      '<label class="small"><b>Mes</b> ' + sel + '</label>' +
      '<label class="small"><b>Fecha del documento</b> <input type="date" id="fechaTodos17" value="' + esc(fechaTodos || '') + '" style="width:auto"></label></div>' +
      '<button class="btn" data-acc17="todos" style="width:100%;font-size:1.08rem;padding:14px 18px;min-height:54px;border-radius:14px;background:linear-gradient(90deg,#f97316,#ec4899,#8b5cf6,#3b82f6);box-shadow:0 4px 14px rgba(139,92,246,.35)"' + (incl.length ? '' : ' disabled') + '>' +
      '⬇️ Descargar los anexos de ' + esc(MESES[+mesTodos.slice(5) - 1]) + ' de todos los cursos (un PDF)</button>' +
      '<p class="small" style="margin-top:8px">' + (incl.length ? 'Incluye: <b>' + incl.map(esc).join(', ') + '</b> (Anexo X y Anexo XII de cada uno, cada anexo en una hoja).' : 'Este mes todavía no hay sesiones guardadas en ningún curso.') +
      (fuera.length ? ' <span class="muted">Sin sesiones este mes: ' + fuera.map(esc).join(', ') + '.</span>' : '') + '</p></div>';
  }

  const _rAcomp17 = rAcomp;
  rAcomp = function () {
    const html = _rAcomp17();
    if (esMon() || !D.grupos || !Object.keys(D.grupos).length) return html;
    const fin = html.indexOf('<div class="card"', html.indexOf('PROA Andalucía · Acompañamiento'));
    return fin > 0 ? html.slice(0, fin) + tarjeta() + html.slice(fin) : tarjeta() + html;
  };

  document.addEventListener('change', e => {
    if (e.target.id === 'mesTodos17') { mesTodos = e.target.value; elegido = true; render(); }
    if (e.target.id === 'fechaTodos17') fechaTodos = e.target.value;
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-acc17]'); if (!b) return;
    const mes = mesTodos, { fns } = documentos(mes);
    if (!fns.length) return toast('No hay sesiones guardadas este mes', 'err');
    const t0 = b.innerHTML; b.disabled = true; b.textContent = '⏳ Preparando los anexos…';
    try {
      const bl = await window.anexosAPdf(fns);
      if (!bl) throw new Error('sin documento');
      bajar(bl, 'PROA - Anexos X y XII - todos los cursos - ' + MESES[+mes.slice(5) - 1] + ' ' + mes.slice(0, 4) + '.pdf');
      toast('✅ Descargado');
    } catch (er) { console.warn(er); toast('No se ha podido preparar el PDF', 'err'); }
    b.disabled = false; b.innerHTML = t0;
  });
})();
