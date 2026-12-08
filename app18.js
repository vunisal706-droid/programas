// ─── Plan de Apertura: persona que pasa lista del comedor y del aula matinal (la asigna Dirección) ───
// Nube: apertura/_resp = clave del perfil (p. ej. 'mercedes'). Sin valor = pendiente de asignar.
// Las listas, los días y las bajas no se tocan al cambiar de persona.
'use strict';
const respApt = () => ((D.apertura || {})._resp) || '';
function syncResp(red) {
  const r = respApt();
  Object.entries(PERFILES).forEach(([k, p]) => { if (p.mon) p.apertura = k === r; });
  if (!PERFIL) return;
  const yo = PERFILES[PERFIL] || {};
  document.body.classList.toggle('apt', !!yo.apertura);
  // Monitor/a sin el servicio asignado: fuera los nombres del comedor y del aula matinal de este móvil
  if (red && yo.mon && !yo.apertura) {
    Object.keys(SRV).forEach(s => { try { localStorage.removeItem(AKEY(s)); } catch (e) { } });
    ['comedor', 'matinal'].forEach(s => { if (D.apertura && D.apertura[s]) delete D.apertura[s]; });
  }
  if (yo.mon && !yo.soloApt && !yo.apertura && seccion === 'apertura') irA('acomp');
}
const _render18 = render;
render = function () { syncResp(); return _render18.apply(this, arguments); };

const _rApt18 = RENDER.apertura;
RENDER.apertura = function () {
  syncResp();
  const r = respApt(), P = PERFILES[r];
  if (esMon() && !puedeApt()) return '<div class="card" style="border-left:5px solid #e08a1e"><h2>⏳ Plan de Apertura pendiente de asignar</h2>' +
    '<p>Todavía no tienes asignado pasar lista del comedor ni del aula matinal. Cuando Dirección te lo asigne, aparecerá aquí la lista.</p></div>';
  if (esMon()) return _rApt18();
  const ops = '<option value="">⏳ Pendiente de asignar</option>' + Object.entries(PERFILES).filter(([, p]) => p.mon)
    .map(([k, p]) => '<option value="' + k + '"' + (k === r ? ' selected' : '') + '>' + esc(p.emoji + ' ' + p.nombre) + '</option>').join('');
  const card = '<div class="card" style="border-left:5px solid ' + (P ? 'var(--ok)' : '#e0b100') + '"><div class="card-h"><h2>👤 Quién pasa lista</h2></div>' +
    '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><select id="respApt" style="width:auto;min-width:230px">' + ops + '</select></div>' +
    (P ? '<p class="small" style="margin-top:8px">✅ <b>' + esc(P.nombre) + '</b> marca las ausencias del comedor y del aula matinal desde su móvil (usuario <b>' + esc(P.idea) + '</b>). Mándale los nombres con «Enviar nombres a las monitoras».</p>'
      : '<div class="aviso" style="margin-top:8px">Ahora mismo <b>nadie</b> pasa lista desde su móvil. Las listas y los días ya marcados se conservan; mientras tanto puedes marcar tú aquí. Cuando sepas quién coordina, elígela arriba.</div>') + '</div>';
  return card + _rApt18();
};
document.addEventListener('change', e => {
  if (e.target.id !== 'respApt' || esMon()) return;
  const v = e.target.value || null;
  guardar('apertura/_resp', v); syncResp();
  toast(v ? 'Plan de Apertura asignado a ' + PERFILES[v].nombre : 'Plan de Apertura pendiente de asignar'); render();
});
