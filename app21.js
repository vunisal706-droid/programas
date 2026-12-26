// ─── Los días sin cole no aparecen, no se marcan y no cuentan ───
// Se quitan de los datos al leerlos (solo en este dispositivo): en la nube no se borra nada.
'use strict';
(function () {
  const quita = o => { let n = 0; Object.keys(o || {}).forEach(f => { if (/^\d{4}-\d\d-\d\d$/.test(f) && sinCole(f)) { delete o[f]; n++; } }); return n; };
  function limpiar() {
    if (!D) return 0; let n = 0;
    Object.values(D.sesiones || {}).forEach(S => { n += quita(S); });
    Object.values(D.informes || {}).forEach(I => {
      Object.values((I || {})._hoja || {}).forEach(h => { n += quita((h || {}).dias); });
      Object.entries((I || {})._asis || {}).forEach(([mes, X]) => { if (!X) return;
        const ok = L => (Array.isArray(L) ? L : Object.values(L || {})).filter(d => { const si = !sinCole(mes + '-' + pad(+d)); if (!si) n++; return si; });
        if (X.doc) X.doc = ok(X.doc); Object.keys(X.alu || {}).forEach(a => { X.alu[a] = ok(X.alu[a]); }); });
    });
    return n;
  }
  // Antes de pintar, siempre
  const _render21 = render;
  render = function () {
    if (limpiar()) [typeof BORR !== 'undefined' && BORR, typeof BORR2 !== 'undefined' && BORR2].forEach(B => B && Object.keys(B).forEach(k => { if (!B[k].cambiado) delete B[k]; }));
    [BORR, BORR2].forEach(B => Object.values(B).forEach(b => { b.filas = b.filas.filter(r => !sinCole(r.f)); }));
    return _render21.apply(this, arguments);
  };
  // Hojas y firmas guardadas en el móvil de cada monitor/a
  const _relleno21 = rellenoMon; rellenoMon = function (gid, mes) { const R = _relleno21(gid, mes); if (R) quita(R.dias); return R; };
  const _conFirmas21 = hojaConFirmas; hojaConFirmas = function (gid, mes, R) { const H = _conFirmas21(gid, mes, R); quita(H.dias); return H; };
  const _desdeAsis21 = hojaDesdeAsis; hojaDesdeAsis = function (gid, mes) { const R = _desdeAsis21(gid, mes); quita(R.dias); return R; };
})();
