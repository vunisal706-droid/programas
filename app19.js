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
