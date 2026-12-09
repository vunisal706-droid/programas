// ─── Plan de Apertura: quién pasa lista en cada servicio (lo asigna Dirección) ───
// Nube: apertura/_resp = { matinal: 'esther', comedor: '' }. Sin valor = pendiente de asignar.
// Las listas, los días y las bajas no se tocan al cambiar de persona.
'use strict';
PERFILES.esther = { nombre: 'Esther', emoji: '🧑‍🏫', idea: 'proa.estherysla', rol: 'Monitora (Aula matinal)', mon: true, apertura: false, soloApt: true, prog: ['APT'] };
// Nuria pasa lista del comedor (dic 2026): también entra por el Plan de Apertura
if (PERFILES.nuria) { if (!PERFILES.nuria.prog.includes('APT')) PERFILES.nuria.prog.push('APT'); PERFILES.nuria.rol = 'Monitora (Cuarto y Comedor)'; }
pintarPerfiles();
const respApt = () => { const r = (D.apertura || {})._resp; if (!r) return {}; if (typeof r === 'string') return { comedor: r, matinal: r }; return r; };
const srvDe = k => Object.keys(SRV).filter(s => respApt()[s] === k);
const misSrv = () => !esMon() ? Object.keys(SRV) : srvDe(PERFIL);
function syncResp(red) {
  Object.entries(PERFILES).forEach(([k, p]) => { if (p.mon) p.apertura = srvDe(k).length > 0; });
  if (!PERFIL) return;
  const yo = PERFILES[PERFIL] || {}, mios = misSrv();
  document.body.classList.toggle('apt', !!yo.apertura);
  if (mios.length && !mios.includes(srvSel)) srvSel = mios[0];
  // Monitor/a: fuera de este móvil lo de los servicios que no tiene asignados
  if (red && yo.mon) Object.keys(SRV).filter(s => !mios.includes(s)).forEach(s => {
    try { localStorage.removeItem(AKEY(s)); } catch (e) { }
    if (D.apertura && D.apertura[s]) delete D.apertura[s];
  });
  if (yo.mon && !yo.soloApt && !yo.apertura && seccion === 'apertura') irA('acomp');
}
const _render18 = render;
render = function () { syncResp(); return _render18.apply(this, arguments); };

const _rApt18 = RENDER.apertura;
RENDER.apertura = function () {
  syncResp();
  if (esMon() && !puedeApt()) return '<div class="card" style="border-left:5px solid #e08a1e"><h2>⏳ Plan de Apertura pendiente de asignar</h2>' +
    '<p>Todavía no tienes asignado pasar lista del comedor ni del aula matinal. Cuando Dirección te lo asigne, aparecerá aquí la lista.</p></div>';
  if (esMon()) return _rApt18();
  const R = respApt();
  const fila = s => { const P = PERFILES[R[s]];
    return '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0"><b style="min-width:140px">' + SRV[s].e + ' ' + SRV[s].n + '</b>' +
      '<select data-resp="' + s + '" style="width:auto;min-width:230px"><option value="">⏳ Pendiente de asignar</option>' +
      Object.entries(PERFILES).filter(([, p]) => p.mon).map(([k, p]) => '<option value="' + k + '"' + (k === R[s] ? ' selected' : '') + '>' + esc(p.emoji + ' ' + p.nombre) + '</option>').join('') + '</select>' +
      (P ? '<span class="small">✅ usuario <b>' + esc(P.idea) + '</b></span>' : '<span class="small" style="color:#b45309;font-weight:700">Nadie pasa lista desde su móvil</span>') + '</div>'; };
  const pend = Object.keys(SRV).some(s => !PERFILES[R[s]]);
  const card = '<div class="card" style="border-left:5px solid ' + (pend ? '#e0b100' : 'var(--ok)') + '"><div class="card-h"><h2>👤 Quién pasa lista</h2></div>' +
    Object.keys(SRV).map(fila).join('') +
    '<p class="small muted" style="margin-top:6px">Cada persona solo ve el servicio que tiene asignado. Lo pendiente lo puedes marcar tú aquí; las listas y los días ya marcados se conservan. Mándale los nombres con «Enviar nombres a las monitoras».</p></div>';
  return card + _rApt18();
};
document.addEventListener('change', e => {
  const s = e.target.dataset && e.target.dataset.resp; if (!s || esMon()) return;
  const R = Object.assign({}, respApt()), v = e.target.value; if (v) R[s] = v; else delete R[s];
  guardar('apertura/_resp', Object.keys(R).length ? R : null); syncResp();
  toast(SRV[s].n + ': ' + (v ? PERFILES[v].nombre : 'pendiente de asignar')); render();
});
