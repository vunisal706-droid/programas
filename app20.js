// ─── Horas de las monitoras para la empresa que las contrata (Dedi) ───
// Solo suma lo que ya hay en «Sesiones dadas» (la misma fuente que las horas de siempre). No cambia nada de lo guardado.
// Manolo no entra: es maestro del centro, no monitor de la empresa.
// Nube: ajustes/dedi = { empresa, precio, importe }  (solo Dirección)
'use strict';
(function () {
  const MAESTROS = ['manolo'];
  const COL = ['#7a4fc9', '#0f8a7e', '#d9622b', '#2f5fb3', '#c0356f', '#8a6d00'];       // una por grupo
  const JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', JSZIP = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
  let per = null, tocado = false;
  const cfg = () => Object.assign({ empresa: 'Dedi', precio: EUROS.A, importe: false }, (D.ajustes || {}).dedi || {});
  const mesT = m => MESES[+m.slice(5) - 1], May = t => t.charAt(0).toUpperCase() + t.slice(1), mesL = m => May(mesT(m)) + ' ' + m.slice(0, 4);
  const num = n => (Math.round(n * 100) / 100).toLocaleString('es-ES', { maximumFractionDigits: 2 });
  const hTxt = n => num(n) + ' h', pl = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  const dd = f => +f.slice(8), fNum = f => f.slice(8) + '/' + f.slice(5, 7) + '/' + f.slice(0, 4), diaS = f => May(DSEM[new Date(f + 'T12:00').getDay()]);
  const minutos = h => { const p = String(h || '').split(':'); return p.length > 1 ? +p[0] * 60 + +p[1] : null; };
  const EN_PAPEL = ['2026-10'];   // meses con los documentos hechos y firmados a mano: no se reclaman firmas ni asistencia en la app
  const MOT = { noAlumnado: 'sin alumnado', noDocente: 'ausencia de la monitora', festivo: 'festivo u otra causa' };
  const deCentro = g => g.monitor ? MAESTROS.includes(g.monitor) : g.mod !== 'A';
  const orden = () => Object.entries(D.grupos || {}).sort((a, b) => ordGrupo(a[1]) - ordGrupo(b[1]) || (a[1].nombre || '').localeCompare(b[1].nombre || ''));
  // Se entrega por trimestres (los mismos de la app): octubre-diciembre, enero-marzo y abril-mayo
  const TRI = ['1.er trimestre', '2.º trimestre', '3.er trimestre'], mesesTri = t => mesesProg().filter(m => triDe(m + '-15') === t);
  const mesesDe = p => { const ms = p === 'curso' ? mesesProg() : mesesTri(+p.slice(1)), v = ms.filter(m => m <= hoyIso().slice(0, 7)); return v.length ? v : ms; };
  const colsDe = ms => per === 'curso' ? [1, 2, 3].map(t => ({ t: TRI[t - 1].replace('trimestre', 'trim.'), ms: ms.filter(m => triDe(m + '-15') === t) })).filter(c => c.ms.length) : ms.map(m => ({ t: May(mesT(m)), ms: [m] }));
  const enCol = (dias, c) => dias.filter(x => c.ms.includes(x.f.slice(0, 7))).reduce((a, x) => a + x.h, 0), o0 = n => n ? num(n) : '–';

  function datos(meses) {
    const M = {}, avisos = [], ok = [], fuera = []; let nc = 0;
    orden().forEach(([gid, g]) => {
      if (deCentro(g)) { fuera.push(g.nombre + ' (' + (g.docente || 'maestro del centro') + ')'); return; }
      const k = g.monitor || (g.docente || '').trim().toLowerCase() || gid, col = COL[nc++ % COL.length];
      const m = M[k] = M[k] || { k, nombre: g.docente || (PERFILES[g.monitor] || {}).nombre || 'Sin nombre', grupos: [], dias: [], no: [], horas: 0 };
      const G = { gid, nombre: g.nombre || '', col, horas: 0, ses: 0 }; m.grupos.push(G);
      const S = (D.sesiones || {})[gid] || {};
      meses.forEach(mes => {
        const F = Object.keys(S).filter(f => f.startsWith(mes)).sort(), dadas = F.filter(f => S[f].impartida);
        dadas.forEach(f => { const fe = sinCole(f), w = new Date(f + 'T12:00').getDay();
          if (fe) avisos.push([gid, mes, '⛔ ' + g.nombre + ', ' + fechaCorta(f) + ': ese día no hubo cole (' + fe.nombre + ') y está sumando horas. Desmárcalo en «Sesiones dadas».']);
          else if ((g.dias || []).length && !g.dias.includes(w)) avisos.push([gid, mes, g.nombre + ', ' + fechaCorta(f) + ': es ' + DSEM[w].toLowerCase() + ' y este grupo no tiene clase ese día de la semana. Compruébalo.']); });
        dadas.forEach(f => { const s = S[f], h = +s.horas || 0, hi = s.hi || g.hi || '16:00', hf = s.hf || g.hf || '18:00';
          m.dias.push({ f, G, hi, hf, h }); G.horas += h; G.ses++; m.horas += h;
          const dur = (minutos(hf) - minutos(hi)) / 60; if (!h) avisos.push([gid, mes, g.nombre + ', ' + fechaCorta(f) + ': la sesión está marcada con 0 horas.']); else if (Math.abs(dur - h) > .01) avisos.push([gid, mes, g.nombre + ', ' + fechaCorta(f) + ': de ' + hi + ' a ' + hf + ' no son ' + hTxt(h) + '.']); });
        F.filter(f => !S[f].impartida).forEach(f => m.no.push({ f, G, mot: MOT[S[f].motivo] || 'no impartida' }));
        // Comprobaciones (solo en pantalla, no salen en el documento)
        const n = dadas.filter(f => !sinCole(f)).map(dd), X = asisDe(gid, mes), H = ((((D.informes || {})[gid] || {})._hoja || {})[mes] || {}).dias, falta = [];
        const dif = (A, B) => A.filter(x => !B.includes(x)), et = g.nombre + ' · ' + mesT(mes) + ': ';
        if (X) { const a = (X.doc || []).filter(d => !sinCole(mes + '-' + pad(d))), mas = dif(a, n), men = dif(n, a);
          if (mas.length) avisos.push([gid, mes, et + 'en la asistencia vino el día ' + mas.join(', ') + ' y no está en «Sesiones dadas». Esas horas no se están sumando.']);
          if (men.length) avisos.push([gid, mes, et + 'el día ' + men.join(', ') + ' suma horas, pero no está en la asistencia.']);
          if (!mas.length && !men.length && n.length) ok.push(et + 'coincide con la asistencia'); }
        else if (n.length && !EN_PAPEL.includes(mes)) falta.push('asistencia');
        if (H && !EN_PAPEL.includes(mes)) { const fir = Object.entries(H).filter(([, x]) => x && x.fx).map(([f]) => dd(f)), s = dif(n, fir); if (s.length) avisos.push([gid, mes, et + 'sin firmar en el Anexo X el día ' + s.join(', ') + '.']); else if (n.length) ok.push(et + 'Anexo X firmado'); }
        const sin = diasPrevistos(g, mes).filter(f => f <= hoyIso() && !S[f] && !(X && (X.doc || []).includes(dd(f)))).map(dd);
        if (sin.length && !(X && n.length)) avisos.push([gid, mes, et + (n.length ? 'días previstos sin marcar: ' : 'no hay sesiones marcadas. Días previstos: ') + sin.join(', ') + '.']);
        if (falta.length) avisos.push([gid, mes, et + 'no hay asistencia guardada para comparar.']);
      });
    });
    const L = Object.values(M).map(m => { m.dias.sort((a, b) => a.f.localeCompare(b.f) || a.hi.localeCompare(b.hi)); m.no.sort((a, b) => a.f.localeCompare(b.f));
      m.dias.forEach((x, i) => { const y = m.dias[i + 1]; if (y && y.f === x.f && minutos(y.hi) < minutos(x.hf)) avisos.push([x.G.gid, x.f.slice(0, 7), m.nombre + ', ' + fechaCorta(x.f) + ': tiene dos grupos a la misma hora (' + x.G.nombre + ' y ' + y.G.nombre + ').']); }); return m; });
    return { L, avisos, ok, fuera, meses, horas: L.reduce((a, m) => a + m.horas, 0), ses: L.reduce((a, m) => a + m.dias.length, 0) };
  }
  function acumulado(hasta) { const ms = mesesProg().filter(m => m <= hasta), cs = [1, 2, 3].map(t => ({ t: TRI[t - 1], ms: ms.filter(m => triDe(m + '-15') === t) })).filter(c => c.ms.length); return { cs, X: datos(ms) }; }
  const titulo = () => per === 'curso' ? 'Resumen del curso ' + CURSO.replace('-', '/') : TRI[+per.slice(1) - 1] + ' · ' + CURSO.replace('-', '/');
  const rango = X => X.meses.length === 1 ? mesL(X.meses[0]) : May(mesT(X.meses[0])) + (X.meses[0].slice(0, 4) === X.meses[X.meses.length - 1].slice(0, 4) ? '' : ' ' + X.meses[0].slice(0, 4)) + ' a ' + mesL(X.meses[X.meses.length - 1]).toLowerCase();
  const fichero = () => 'Horas monitoras PROA - ' + (per === 'curso' ? 'Resumen del curso ' : ['Primer', 'Segundo', 'Tercer'][+per.slice(1) - 1] + ' trimestre ') + CURSO.replace('/', '-');

  // ─── Tarjeta en pantalla ───
  function tarjeta() {

    if (!tocado) { const h = [3, 2, 1].filter(t => t <= trimestreActual()); per = 't' + (h.find(t => datos(mesesTri(t)).ses) || h[0]); }
    const X = datos(mesesDe(per)), C = cfg(), av = X.avisos;
    const sel = '<select id="per20" aria-label="Trimestre" style="width:auto;font-weight:700">' + TRI.map((t, i) => '<option value="t' + (i + 1) + '"' + ('t' + (i + 1) === per ? ' selected' : '') + '>' + t + '</option>').join('') + '<option value="curso"' + (per === 'curso' ? ' selected' : '') + '>Todo el curso</option></select>';
    const mon = m => '<div style="background:#fff;border:1px solid var(--border);border-radius:16px;padding:14px"><div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><b style="font-size:1.05rem">' + esc(m.nombre) + '</b><b style="font-family:\'Bricolage Grotesque\';font-size:1.7rem;line-height:1;white-space:nowrap;color:var(--proa)">' + hTxt(m.horas) + '</b></div>' +
      '<div style="display:flex;height:12px;border-radius:99px;overflow:hidden;background:#edf1f7;margin:10px 0">' + m.grupos.map(g => g.horas ? '<i style="flex:' + g.horas + ';background:' + g.col + '"></i>' : '').join('') + '</div>' +
      m.grupos.map(g => '<div style="display:flex;justify-content:space-between;font-size:.92rem;padding:2px 0"><span><i style="display:inline-block;width:11px;height:11px;border-radius:4px;background:' + g.col + ';margin-right:7px"></i>' + esc(g.nombre) + '</span><span><b>' + hTxt(g.horas) + '</b> <span class="muted">· ' + pl(g.ses, 'sesión', 'sesiones') + '</span></span></div>').join('') +
      '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:9px;padding-top:9px;border-top:1px solid var(--border)">' + colsDe(X.meses).map(c => '<span style="background:#f3eefc;color:#5a3699;border-radius:99px;padding:4px 11px;font-size:.88rem">' + c.t + ' <b>' + hTxt(enCol(m.dias, c)) + '</b></span>').join('') + '</div></div>';
    return '<div class="card" id="dedi20" style="border:0;background:linear-gradient(135deg,#efe8fb,#fff 45%,#fdebe2);box-shadow:0 6px 22px rgba(122,79,201,.18)"><div class="card-h"><h2>🏢 Horas de las monitoras para ' + esc(C.empresa) + '</h2>' + sel + '</div>' +
      '<div class="kpis"><div class="kpi" style="background:var(--proa);color:#fff"><b>' + hTxt(X.horas) + '</b><span style="color:#fff">en total</span></div><div class="kpi" style="background:#fff"><b>' + X.ses + '</b><span>' + (X.ses === 1 ? 'sesión' : 'sesiones') + '</span></div><div class="kpi" style="background:#fff"><b>' + X.L.length + '</b><span>' + (X.L.length === 1 ? 'monitora' : 'monitoras') + '</span></div>' + (C.importe ? '<div class="kpi" style="background:#fff"><b>' + eur(X.horas * C.precio) + '</b><span>para ' + esc(C.empresa) + '</span></div>' : '') + '</div>' +
      '<div class="grid" style="margin:12px 0">' + X.L.map(mon).join('') + '</div>' +
      (av.length ? '<div class="aviso"><b>Antes de enviarlo, mira esto:</b><ul style="margin:6px 0 0 18px">' + av.map(([g, m, t]) => '<li style="margin-bottom:4px">' + esc(t) + ' <button class="btn sec peq" data-ir20="' + esc(g) + '|' + m + '">Ver</button></li>').join('') + '</ul></div>' : X.ses ? '<div class="aviso verde"><b>✔ Todo cuadra</b> con la asistencia y con lo firmado.</div>' : '') +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px"><button class="btn" data-acc20="pdf" style="font-size:1.05rem;padding:13px 20px;background:var(--proa)"' + (X.ses ? '' : ' disabled') + '>⬇️ Informe en PDF</button><button class="btn sec" data-acc20="excel"' + (X.ses ? '' : ' disabled') + '>📊 Excel</button><button class="btn sec" data-acc20="msg"' + (X.ses ? '' : ' disabled') + '>💬 Copiar mensaje</button></div>' +
      (X.fuera.length ? '<p class="small muted" style="margin-top:10px">No se incluye a ' + X.fuera.map(esc).join(', ') + ': es personal del centro.</p>' : '') +
      '<details style="margin-top:8px"><summary>Opciones del informe</summary><div class="g2"><div><label for="emp20">Nombre de la empresa</label><input id="emp20" data-cfg20="empresa" value="' + esc(C.empresa) + '"></div><div><label for="pre20">Lo que cobra ' + esc(C.empresa) + ' por hora (€)</label><input id="pre20" type="number" step="0.01" min="0" data-cfg20="precio" value="' + esc(C.precio) + '"></div></div><label style="display:flex;gap:8px;align-items:center;color:var(--text)"><input type="checkbox" data-cfg20="importe"' + (C.importe ? ' checked' : '') + ' style="width:20px;height:20px"> Poner también el importe total para ' + esc(C.empresa) + '</label><p class="small muted" style="margin-top:6px">Sale solo el total, nunca al lado de cada monitora: lo que ' + esc(C.empresa) + ' les paga a ellas no lo lleva la app.</p></details></div>';
  }

  // ─── PDF ───
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), claro = (h, a) => rgb(h).map(v => Math.round(v * a + 255 * (1 - a)));
  async function imagen(src) { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0); return c.toDataURL('image/jpeg', .92); }
  async function pdf(X) {
    await cargarScript(JSPDF); cargarCalCole();
    const C = cfg(), eu = C.importe, A = acumulado(X.meses[X.meses.length - 1]), P = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true }), W = 210, MG = 16, AN = W - 2 * MG, INK = '#1c2638', MU = '#5d6b82', MO = '#7a4fc9';
    let logo = null, cole = null; try { logo = await imagen('img/logos-fse-proa.png'); cole = await imagen('img/colegio.png'); } catch (e) { console.warn(e); }
    let y = 0;
    const T = (t, x, yy, o = {}) => { P.setFont('helvetica', o.b ? 'bold' : 'normal'); P.setFontSize(o.s || 10); P.setTextColor(...rgb(o.c || INK)); P.text(String(t), x, yy, { align: o.a || 'left', maxWidth: o.w }); };
    const anc = (t, s, b) => { P.setFont('helvetica', b ? 'bold' : 'normal'); P.setFontSize(s); return P.getTextWidth(String(t)); };
    const cabe = (t, w, s, b) => { while (s > 6 && anc(t, s, b) > w) s -= .5; return s; };
    const R = (x, yy, w, h, c, r = 3) => { P.setFillColor(...(Array.isArray(c) ? c : rgb(c))); P.roundedRect(x, yy, w, h, r, r, 'F'); };
    const linea = (yy, c = '#d9e1ee') => { P.setDrawColor(...rgb(c)); P.setLineWidth(.25); P.line(MG, yy, W - MG, yy); };
    const cab = () => { if (logo) P.addImage(logo, 'JPEG', (W - 150) / 2, 7, 150, 150 * 89 / 1400, 'logo', 'FAST'); y = 23; };
    const pagina = () => { P.addPage(); cab(); };
    const hueco = h => { if (y + h > 280) { pagina(); return true; } return false; };
    const H2 = (t, extra) => { hueco(24); T(t, MG, y + 5, { s: 14, b: 1, c: '#1f3f7a' }); if (extra) T(extra, W - MG, y + 5, { s: 9.5, c: MU, a: 'right' }); y += 10; };
    function tablaP(cols, filas, pie) {   // cols: [título, ancho, alineación]
      const hd = () => { R(MG, y, AN, 7.5, '#1f3f7a', 2); let x = MG; cols.forEach(c => { T(c[0], c[2] === 'right' ? x + c[1] - 3 : x + 3, y + 5.1, { s: 9, b: 1, c: '#ffffff', a: c[2] }); x += c[1]; }); y += 7.5; };
      const fila = (f, o) => { let x = MG; if (o.bg) R(MG, y, AN, 7, o.bg, .01); f.forEach((v, i) => { const c = cols[i], q = v && typeof v === 'object' ? v : { t: v }; let dx = 3; if (q.col) { R(x + 3, y + 1.9, 3.2, 3.2, q.col, .9); dx = 8.5; } T(q.t, c[2] === 'right' ? x + c[1] - 3 : x + dx, y + 4.9, { s: cabe(q.t, c[1] - dx - 2, 9.5, o.b), b: o.b, a: c[2], c: o.c }); x += c[1]; }); y += 7; };
      hueco(26); hd(); filas.forEach((f, i) => { if (hueco(pie && i === filas.length - 1 ? 16 : 8)) hd(); fila(f, { bg: i % 2 ? '#f6f8fc' : null }); }); if (pie) { fila(pie, { b: 1, bg: '#efe8fb', c: '#5a3699' }); } y += 5;
    }
    // Anillo del total
    function anillo(cx, cy, r, g) { const tot = X.horas || 1; let a0 = -Math.PI / 2; const PT = []; X.L.forEach(m => m.grupos.forEach(q => q.horas && PT.push(q))); PT.forEach(q => { const a1 = a0 + 2 * Math.PI * q.horas / tot, n = Math.max(2, Math.ceil((a1 - a0) / .05)), pts = []; for (let i = 0; i <= n; i++) { const t = a0 + (a1 - a0) * i / n; pts.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } for (let i = n; i >= 0; i--) { const t = a0 + (a1 - a0) * i / n; pts.push([cx + (r - g) * Math.cos(t), cy + (r - g) * Math.sin(t)]); }
        P.setFillColor(...rgb(q.col)); P.setDrawColor(255, 255, 255); P.setLineWidth(.7); P.lines(pts.slice(1).map((p, i) => [p[0] - pts[i][0], p[1] - pts[i][1]]), pts[0][0], pts[0][1], [1, 1], 'FD', true); a0 = a1; }); }
    // Calendario de un mes
    function calendario(m, mes, x, yy, w, ch) {
      const cw = w / 5, [a, b] = [+mes.slice(0, 4), +mes.slice(5)], n = new Date(a, b, 0).getDate(), gr = ch > 9; let fila = 0, alguno = false;
      ['L', 'M', 'X', 'J', 'V'].forEach((d, i) => T(d, x + cw * i + cw / 2, yy + 3, { s: 8, b: 1, c: MU, a: 'center' })); yy += 5;
      for (let d = 1; d <= n; d++) { const f = mes + '-' + pad(d), s = new Date(f + 'T12:00').getDay(); if (s < 1 || s > 5) continue; if (s === 1 && alguno) fila++; alguno = true;
        const cx = x + cw * (s - 1) + .7, cy = yy + fila * ch + .7, q = m.dias.filter(z => z.f === f), fw = cw - 1.4, fh = ch - 1.4, no = m.no.some(z => z.f === f) || sinCole(f);
        if (q.length) { q.forEach((z, i) => R(cx + i * fw / q.length, cy, fw / q.length - (i < q.length - 1 ? .5 : 0), fh, z.G.col, 1.8)); T(d, cx + 2, cy + (gr ? 4.3 : fh / 2 + 1.3), { s: gr ? 9 : 7.5, b: 1, c: '#ffffff' }); if (gr) T(q.map(z => hTxt(z.h)).join(' + '), cx + fw - 2, cy + fh - 2, { s: 9.5, b: 1, c: '#ffffff', a: 'right' }); }
        else { R(cx, cy, fw, fh, no ? '#e9edf3' : '#f6f8fc', 1.8); T(d, cx + 2, cy + (gr ? 4.3 : fh / 2 + 1.3), { s: gr ? 9 : 7.5, c: no ? '#8a97aa' : MU }); if (no && gr) T('no hubo', cx + fw - 2, cy + fh - 2, { s: 7, c: '#7b889b', a: 'right' }); } }
      return yy + (fila + 1) * ch;
    }
    // ── Portada con el resumen
    cab(); const alto = 50, n = 90; for (let i = 0; i < n; i++) { const t = i / n, a = rgb('#5a3699'), b = rgb('#c0356f'); P.setFillColor(...a.map((v, j) => Math.round(v + (b[j] - v) * t))); P.rect(MG + AN * i / n, y, AN / n + .3, alto, 'F'); }
    if (cole) { R(W - MG - 33, y + 8, 26, 23, '#ffffff', 3); P.addImage(cole, 'JPEG', W - MG - 31, y + 9.5, 22, 22 * 303 / 360, 'cole', 'FAST'); }
    T('INFORME DE HORAS IMPARTIDAS', MG + 8, y + 11, { s: 9.5, b: 1, c: '#ffffff' }); const tt = titulo(X); T(tt, MG + 8, y + 23, { s: cabe(tt, AN - 50, 25, 1), b: 1, c: '#ffffff' }); T(rango(X) + ' · PROA Andalucía, Acompañamiento Escolar', MG + 8, y + 31, { s: 11, c: '#ffffff' });
    T('Para ' + C.empresa, MG + 8, y + 43, { s: 11.5, b: 1, c: '#ffffff' }); T('CEIP Capitulaciones · Santa Fe (Granada) · 18008853', W - MG - 8, y + 43, { s: 9, c: '#ffffff', a: 'right' }); y += alto + 9;
    const y0 = y; anillo(MG + 27, y + 27, 26, 8.5); T(num(X.horas), MG + 27, y + 28, { s: 25, b: 1, c: MO, a: 'center' }); T('horas', MG + 27, y + 34, { s: 10, c: MU, a: 'center' });
    const kx = MG + 64, kw = (AN - 64 - 8) / 3; [[X.ses, X.ses === 1 ? 'sesión' : 'sesiones'], [X.L.filter(m => m.horas).length, X.L.filter(m => m.horas).length === 1 ? 'monitora' : 'monitoras'], eu ? [eur(X.horas * C.precio), 'para ' + C.empresa] : [X.L.reduce((a, m) => a + m.grupos.filter(g => g.horas).length, 0), 'grupos']].forEach((k, i) => { const x = kx + i * (kw + 4); R(x, y, kw, 21, '#f6f8fc'); T(k[0], x + 5, y + 11, { s: cabe(k[0], kw - 8, 19, 1), b: 1 }); T(k[1], x + 5, y + 17, { s: 9, c: MU }); });
    let yb = y + 30; X.L.forEach(m => { T(m.nombre, kx, yb, { s: 10.5, b: 1 }); T(hTxt(m.horas), W - MG, yb, { s: 12, b: 1, c: MO, a: 'right' }); const mx = Math.max(...X.L.map(q => q.horas), 1), an = W - MG - kx; R(kx, yb + 2.2, an, 4, '#edf1f7', 2); let x = kx; m.grupos.forEach(g => { const w = an * g.horas / mx; if (w > 0) { R(x, yb + 2.2, w, 4, g.col, 1); x += w; } }); yb += 13; }); y = Math.max(y0 + 60, yb + 2);
    const cs = colsDe(X.meses), fin = [22, 22], cw = 22, lib = AN - fin.reduce((a, b) => a + b, 0) - cw * cs.length, lm = Math.min(58, lib * .69), todos = X.L.flatMap(m => m.dias);
    H2(per === 'curso' ? 'Resumen del curso' : 'Resumen del trimestre', 'Horas por ' + (per === 'curso' ? 'trimestre' : 'mes'));
    tablaP([['Monitora', lm], ['Grupo', lib - lm], ...cs.map(c => [c.t, cw, 'right']), ['Sesiones', fin[0], 'right'], ['Horas', fin[1], 'right']],
      X.L.flatMap(m => m.grupos.map(g => [m.nombre, { t: g.nombre, col: g.col }, ...cs.map(c => o0(enCol(m.dias.filter(x => x.G === g), c))), g.ses, num(g.horas)])), ['Total', '', ...cs.map(c => o0(enCol(todos, c))), X.ses, num(X.horas)]);
    // El dinero es de la empresa, no de cada monitora: solo sale el total, una vez
    if (eu) { hueco(20); R(MG, y, AN, 16, '#efe8fb', 3); T('Importe para ' + C.empresa, MG + 6, y + 7, { s: 11, b: 1, c: '#4b2c8a' }); T(hTxt(X.horas) + ' × ' + num(C.precio) + ' €/hora', MG + 6, y + 12.3, { s: 9, c: MU }); T(eur(X.horas * C.precio), W - MG - 6, y + 10.5, { s: 17, b: 1, c: MO, a: 'right' }); y += 22; }
    if (per !== 'curso' && A.cs.length > 1) { H2('Lo que va de curso', 'Horas por trimestre'); const cm = 30, lab = AN - cm * (A.cs.length + 1), td = A.X.L.flatMap(m => m.dias); tablaP([['Monitora', lab], ...A.cs.map(c => [c.t, cm, 'right']), ['Total', cm, 'right']], A.X.L.map(m => [m.nombre, ...A.cs.map(c => o0(enCol(m.dias, c))), num(m.horas)]), ['Total', ...A.cs.map(c => o0(enCol(td, c))), num(A.X.horas)]); }
    // ── Una ficha por monitora
    X.L.filter(m => m.dias.length || m.no.length).forEach(m => {
      pagina(); R(MG, y, AN, 25, claro(MO, .12), 4); T(m.nombre, MG + 7, y + 11, { s: cabe(m.nombre, 112, 18, 1), b: 1, c: '#4b2c8a' }); T(titulo(X) + ' · ' + pl(m.dias.length, 'sesión', 'sesiones'), MG + 7, y + 18.5, { s: 10, c: '#4a3c68' }); T(hTxt(m.horas), W - MG - 7, y + 14.5, { s: 25, b: 1, c: MO, a: 'right' }); y += 31;
      let lx = MG; m.grupos.forEach(g => { R(lx, y, 4, 4, g.col, 1); const t = g.nombre + ': ' + hTxt(g.horas); T(t, lx + 6, y + 3.3, { s: 10 }); lx += anc(t, 10) + 15; }); y += 9;
      if (X.meses.length === 1) y = calendario(m, X.meses[0], MG, y, AN, 13.5) + 6;
      else { const w = (AN - 12) / 3; let i = 0, fy = y, mxy = y; X.meses.forEach(q => { if (i === 3) { i = 0; fy = mxy + 4; mxy = fy; } T(mesL(q), MG + i * (w + 6), fy + 3, { s: 9.5, b: 1, c: '#1f3f7a' }); mxy = Math.max(mxy, calendario(m, q, MG + i * (w + 6), fy + 5, w, 6.3)); i++; }); y = mxy + 7; }
      H2('Día a día'); const c2 = [['Fecha', 34], ['Día', 36], ['Grupo', 48], ['Horario', 38], ['Horas', 22, 'right']];
      tablaP(c2, m.dias.map(x => [fNum(x.f), diaS(x.f), { t: x.G.nombre, col: x.G.col }, x.hi + ' a ' + x.hf, num(x.h)]), ['Total', '', pl(m.dias.length, 'sesión', 'sesiones'), '', num(m.horas)]);
      if (m.no.length) { H2('Sesiones que no se dieron', 'No suman horas'); tablaP([['Fecha', 34], ['Grupo', 48], ['Motivo', AN - 82]], m.no.map(x => [fNum(x.f), { t: x.G.nombre, col: x.G.col }, May(x.mot)])); }
    });
    hueco(46); y += 4; T('Horas efectivamente impartidas, según las sesiones registradas por el centro.', MG, y, { s: 9.5, c: MU }); y += 9; T('En Santa Fe, a ' + fLarga(hoyIso()) + '.', MG, y, { s: 10.5 }); y += 25; P.setDrawColor(120); P.line(MG, y - 5, MG + 72, y - 5); T('Fdo.: ' + DIRECTOR, MG, y, { s: 10.5, b: 1 }); T('Director del CEIP Capitulaciones', MG, y + 5, { s: 9.5, c: MU });
    const N = P.getNumberOfPages(); for (let i = 1; i <= N; i++) { P.setPage(i); linea(286); T('Horas de las monitoras · PROA Andalucía · ' + titulo(X), MG, 290.5, { s: 8, c: MU }); T(i + ' de ' + N, W - MG, 290.5, { s: 8, c: MU, a: 'right' }); }
    P.setProperties({ title: fichero(X), author: 'CEIP Capitulaciones' }); return P;
  }

  // ─── Excel ───
  async function excel(X) {
    await cargarScript(JSZIP); const C = cfg(), eu = C.importe, A = acumulado(X.meses[X.meses.length - 1]), Z = new window.JSZip(), x = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
    const L = i => i < 26 ? String.fromCharCode(65 + i) : L(Math.floor(i / 26) - 1) + L(i % 26), serie = f => Math.round((Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8)) - Date.UTC(1899, 11, 30)) / 864e5);
    // Estilos: 0 normal, 1 título, 2 cabecera, 3 número, 4 fecha, 5 total, 6 total número, 7 euros, 8 total euros, 9 gris
    const c = (v, s, i, r) => v == null || v === '' ? '<c r="' + L(i) + r + '" s="' + s + '"/>' : typeof v === 'object' ? '<c r="' + L(i) + r + '" s="' + s + '"><f>' + v.f + '</f><v>' + v.v + '</v></c>' : typeof v === 'number' ? '<c r="' + L(i) + r + '" s="' + s + '"><v>' + v + '</v></c>' : '<c r="' + L(i) + r + '" s="' + s + '" t="inlineStr"><is><t xml:space="preserve">' + x(v) + '</t></is></c>';
    const hoja = (tit, cols, filas, tot, extra) => { let r = 4 + filas.length; const cab = cols.map((k, i) => c(k[0], 2, i, 4)).join(''); return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' + cols.map((k, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + k[1] + '" customWidth="1"/>').join('') + '</cols><sheetData><row r="1" ht="24" customHeight="1">' + c(tit, 1, 0, 1) + '</row><row r="2">' + c('CEIP Capitulaciones (18008853) · PROA Andalucía · ' + titulo(X) + ' · ' + rango(X), 9, 0, 2) + '</row><row r="4" ht="20" customHeight="1">' + cab + '</row>' + filas.map((f, j) => '<row r="' + (5 + j) + '">' + f.map((v, i) => c(v, cols[i][2] || 0, i, 5 + j)).join('') + '</row>').join('') + '<row r="' + (r + 1) + '">' + tot(5, r).map((v, i) => c(v, cols[i][2] === 7 ? 8 : cols[i][2] === 3 ? 6 : 5, i, r + 1)).join('') + '</row>' + (extra ? extra(r + 1) : '') + '</sheetData>' + (filas.length ? '<autoFilter ref="A4:' + L(cols.length - 1) + r + '"/>' : '') + '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="portrait" fitToHeight="0"/></worksheet>'; };
    const S = (col, a, b, v) => ({ f: 'SUM(' + col + a + ':' + col + b + ')', v }), te = X.horas * C.precio;
    const cs = colsDe(X.meses), n = cs.length, cH = L(3 + n), td = X.L.flatMap(m => m.dias), ta = A.X.L.flatMap(m => m.dias);
    const f1 = X.L.flatMap(m => m.grupos.map(g => [m.nombre, g.nombre, ...cs.map(c => enCol(m.dias.filter(x => x.G === g), c)), g.ses, g])).map((f, i) => { const g = f.pop(), q = 5 + i; f.push({ f: 'SUM(C' + q + ':' + L(1 + n) + q + ')', v: g.horas }); return f; });
    const f2 = X.L.flatMap(m => m.dias.map(d => [m.nombre, serie(d.f), diaS(d.f), d.G.nombre, d.hi, d.hf, d.h]));
    const H = [['Resumen', hoja('Horas de las monitoras para ' + C.empresa, [['Monitora', 34], ['Grupo', 18], ...cs.map(c => [c.t, 13, 3]), ['Sesiones', 12, 3], ['Horas', 14, 3]], f1, (a, b) => ['Total', '', ...cs.map((c, i) => S(L(2 + i), a, b, enCol(td, c))), S(L(2 + n), a, b, X.ses), S(cH, a, b, X.horas)], eu && (q => '<row r="' + (q + 2) + '">' + c('Importe para ' + C.empresa + ' (' + num(C.precio) + ' €/hora)', 5, 0, q + 2) + cs.map((_, i) => c('', 5, i + 1, q + 2)).join('') + c('', 5, n + 1, q + 2) + c('', 5, n + 2, q + 2) + c({ f: 'ROUND(' + cH + q + '*' + C.precio + ',2)', v: Math.round(te * 100) / 100 }, 8, n + 3, q + 2) + '</row>'))],
      ['Día a día', hoja('Día a día', [['Monitora', 34], ['Fecha', 13, 4], ['Día', 13], ['Grupo', 16], ['Desde', 10], ['Hasta', 10], ['Horas', 10, 3]], f2, (a, b) => ['Total', '', '', '', '', '', S('G', a, b, X.horas)])],
      ['Curso', hoja('Lo que va de curso', [['Monitora', 34], ...A.cs.map(c => [c.t, 16, 3]), ['Total', 12, 3]], A.X.L.map((m, i) => [m.nombre, ...A.cs.map(c => enCol(m.dias, c)), { f: 'SUM(B' + (5 + i) + ':' + L(A.cs.length) + (5 + i) + ')', v: m.horas }]), (a, b) => ['Total', ...A.cs.map((c, i) => S(L(i + 1), a, b, enCol(ta, c))), S(L(A.cs.length + 1), a, b, A.X.horas)])]];
    const xm = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', ns = 'http://schemas.openxmlformats.org/', O = ns + 'officeDocument/2006/relationships';
    Z.file('[Content_Types].xml', xm + '<Types xmlns="' + ns + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + H.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>');
    Z.file('_rels/.rels', xm + '<Relationships xmlns="' + ns + 'package/2006/relationships"><Relationship Id="rId1" Type="' + O + '/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    Z.file('xl/workbook.xml', xm + '<workbook xmlns="' + ns + 'spreadsheetml/2006/main" xmlns:r="' + O + '"><sheets>' + H.map((h, i) => '<sheet name="' + h[0] + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>');
    Z.file('xl/_rels/workbook.xml.rels', xm + '<Relationships xmlns="' + ns + 'package/2006/relationships">' + H.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + O + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rId9" Type="' + O + '/styles" Target="styles.xml"/></Relationships>');
    const F = (b, col, s) => '<font>' + (b ? '<b/>' : '') + '<sz val="' + (s || 11) + '"/><color rgb="FF' + col + '"/><name val="Calibri"/></font>', fi = k => '<fill><patternFill patternType="solid"><fgColor rgb="FF' + k + '"/><bgColor indexed="64"/></patternFill></fill>', xf = (n, f, g, a) => '<xf numFmtId="' + n + '" fontId="' + f + '" fillId="' + g + '" borderId="' + (g === 3 || (f === 0 && g === 0) ? 1 : 0) + '" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"' + (a ? ' applyAlignment="1"><alignment vertical="center"/></xf>' : '/>');
    Z.file('xl/styles.xml', xm + '<styleSheet xmlns="' + ns + 'spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.##"/><numFmt numFmtId="165" formatCode="#,##0.00\\ &quot;€&quot;"/></numFmts><fonts count="5">' + F(0, '1C2638') + F(1, '5A3699', 18) + F(1, 'FFFFFF') + F(1, '5A3699') + F(0, '5D6B82', 10) + '</fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' + fi('7A4FC9') + fi('EFE8FB') + '</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFD9E1EE"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="10">' + xf(0, 0, 0) + xf(0, 1, 0) + xf(0, 2, 2, 1).replace('vertical=', 'horizontal="center" vertical=') + xf(0, 0, 0) + xf(14, 0, 0, 1).replace('vertical=', 'horizontal="center" vertical=') + xf(0, 3, 3) + xf(0, 3, 3) + xf(165, 0, 0) + xf(165, 3, 3) + xf(0, 4, 0) + '</cellXfs></styleSheet>');
    H.forEach((h, i) => Z.file('xl/worksheets/sheet' + (i + 1) + '.xml', h[1]));
    return Z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', compression: 'DEFLATE' });
  }
  function mensaje(X) {
    const C = cfg();
    return 'Buenos días:\n\nOs envío las horas del PROA Andalucía (Acompañamiento Escolar) del CEIP Capitulaciones ' + (per === 'curso' ? 'de lo que va de curso' : 'del ' + TRI[+per.slice(1) - 1]) + ' (' + rango(X).toLowerCase() + '), para que podáis prepararlas con tiempo:\n\n' +
      X.L.filter(m => m.horas).map(m => '• ' + m.nombre + ': ' + hTxt(m.horas) + ' (' + m.grupos.filter(g => g.horas).map(g => g.nombre + ' ' + hTxt(g.horas)).join(', ') + ')').join('\n') + '\n\nTotal: ' + hTxt(X.horas) + (C.importe ? '\nImporte para ' + C.empresa + ': ' + eur(X.horas * C.precio) + ' (' + num(C.precio) + ' €/hora)' : '') + '\n\nEn el informe adjunto va el detalle día a día. Si algo no os cuadra, decídmelo y lo revisamos.\n\nUn saludo,\n' + DIRECTOR + '\nDirector del CEIP Capitulaciones';
  }

  // ─── Engancharlo sin tocar lo que hay ───
  const _rAcomp20 = rAcomp;
  rAcomp = function () {
    const html = _rAcomp20(); if (esMon() || !Object.keys(D.grupos || {}).length) return html;
    const fin = html.indexOf('<div class="card"', html.indexOf('PROA Andalucía · Acompañamiento')); return fin > 0 ? html.slice(0, fin) + tarjeta() + html.slice(fin) : tarjeta() + html;
  };
  const _mem20 = RENDER.memorias;
  RENDER.memorias = () => _mem20().replace('data-doc="cert">📄 Resumen para certificar</button>', m => m + ' <button class="btn sec" data-acc20="ir">🏢 Horas para ' + esc(cfg().empresa) + '</button>');
  const bajar = (blob, n) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = n; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
  document.addEventListener('change', e => {
    if (e.target.id === 'per20') { per = e.target.value; tocado = true; render(); return; }
    const k = e.target.dataset && e.target.dataset.cfg20; if (!k) return;
    const v = k === 'importe' ? e.target.checked : k === 'precio' ? Math.max(0, +e.target.value || 0) : e.target.value.trim() || null; guardar('ajustes/dedi/' + k, v); render();
  });
  document.addEventListener('click', async e => {
    const v = e.target.closest('[data-ir20]'); if (v) { const [g, m] = v.dataset.ir20.split('|'); grupoSel = g; mesResumen = m; render(); const s = $('mesResumen'); if (s) s.closest('.card').scrollIntoView({ behavior: 'smooth' }); return; }
    const b = e.target.closest('[data-acc20]'); if (!b) return; const a = b.dataset.acc20;
    if (a === 'ir') { irA('acomp'); const c = $('dedi20'); if (c) c.scrollIntoView(); return; }
    const X = datos(mesesDe(per)); if (a === 'msg') return copiar(mensaje(X));
    const t0 = b.innerHTML; b.disabled = true; b.textContent = '⏳ Preparando…';
    try { if (a === 'pdf') bajar((await pdf(X)).output('blob'), fichero(X) + '.pdf'); else bajar(await excel(X), fichero(X) + '.xlsx'); toast('✅ Descargado'); }
    catch (er) { console.error(er); toast('No se ha podido preparar. Comprueba la conexión y vuelve a probar', 'err'); }
    if (b.isConnected) { b.disabled = false; b.innerHTML = t0; }
  });
  // Una sola vez, al entrar Dirección (dic 2026): el lunes 2-11-2026 fue festivo (Todos los Santos) y Tercero lo tenía contado como sesión.
  // Se guarda copia de lo que había en ajustes/dedi2nov, por si hubiera que devolverlo. No toca nada más.
  async function quitar2nov() {
    if (esMon() || !PERFIL || (D.ajustes || {}).dedi2nov) return;
    const F = '2026-11-02', x = Object.entries(D.grupos || {}).find(([gid, g]) => /^tercero/i.test((g.nombre || '').trim()) && !deCentro(g) && (((D.sesiones || {})[gid] || {})[F] || {}).impartida);
    if (!x) return;
    const gid = x[0], antes = D.sesiones[gid][F];
    try { await db.ref(BASE + '/ajustes/dedi2nov').set({ grupo: gid, fecha: F, antes }); await db.ref(BASE + '/sesiones/' + gid + '/' + F).set(null); }
    catch (e) { console.warn('dedi2nov', e); return; }
    setLocal('ajustes/dedi2nov', { grupo: gid, fecha: F, antes }); setLocal('sesiones/' + gid + '/' + F, null); cachear(); delete BORR2[gid + '|2026-11'];
    toast('🗓️ Tercero: quitado el 2 de noviembre, que fue festivo'); render();
  }
  setInterval(() => { if (!quitar2nov._ya && PERFIL && !esMon() && D && Object.keys(D.sesiones || {}).length && conectar._sync) { quitar2nov._ya = true; quitar2nov(); } }, 3000);
  window.horasDedi = { datos, mensaje, quitar2nov };
})();
