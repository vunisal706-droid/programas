// Programas del cole · Reuniones quincenales del PROA: orden del día sencillo y fechas sin caer en festivo
'use strict';
// Las casillas para marcar de cada punto están en sala.html (OPC); se reconocen por el principio del título
const ORDEN_QUINCENAL = '1. Asistencia y puntualidad del grupo.\n2. Tareas y contenidos de clase que conviene reforzar en el Acompañamiento.\n3. Evolución general del grupo.\n4. Acuerdos para la próxima quincena.';
const ORDEN_VIEJO = /^1\. Asistencia y puntualidad de la quincena\.\n2\. Tareas y contenidos de clase[^\n]*\n3\. Evolución de cada alumno\/a[^\n]*\n4\. Comunicación con las familias[^\n]*\n5\. Acuerdos para la próxima quincena\.?$/;
// Día de la reunión: si ese día no hay cole, el viernes de esa semana (no hay sesiones de Acompañamiento) o el siguiente día de cole
function fechaReunion(f) {
  if (!sinCole(f)) return f;
  const d = new Date(f + 'T12:00'); d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7));
  for (let i = 0; i < 40 && (sinCole(iso(d)) || [0, 6].includes(d.getDay())); i++) d.setDate(d.getDate() + 1);
  return iso(d);
}
// Una sola vez, al entrar Dirección: solo toca reuniones pendientes en las que nadie ha escrito
async function ordenarQuincenales() {
  if (esMon() || !PERFIL || (D.ajustes || {}).quincSimple) return;
  cargarCalCole();
  for (let i = 0; i < 50 && !(calCole && calCole.sinCole); i++) await new Promise(r => setTimeout(r, 100));
  if (calCole && calCole.listo && calCole.listo.then) await Promise.race([calCole.listo, new Promise(r => setTimeout(r, 3000))]);
  if (!(calCole && calCole.sinCole)) return;
  const hoy = hoyIso(); let n = 0, fallos = 0;
  for (const [k, r0] of Object.entries(D.reuniones || {})) {
    if (!r0 || r0.tipo !== 'quincenal' || !r0.fecha || !r0.prevista || r0.salaAport) continue;
    const cambio = {};
    if (ORDEN_VIEJO.test((r0.acuerdos || '').trim())) cambio.acuerdos = ORDEN_QUINCENAL;
    if (r0.fecha === '2026-12-08') cambio.fecha = hoy <= '2026-12-18' ? '2026-12-18' : fechaReunion(hoy);
    else if (r0.fecha > hoy) { const f = fechaReunion(r0.fecha); if (f !== r0.fecha) cambio.fecha = f; }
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
  if (!fallos) guardar('ajustes/quincSimple', true);   // si algo falló, se reintenta al volver a entrar
  if (n) { toast('🤝 Reuniones del PROA actualizadas: ' + n); render(); }
}
setInterval(() => { if (!ordenarQuincenales._ya && PERFIL && !esMon() && D && Object.keys(D.reuniones || {}).length && conectar._sync) { ordenarQuincenales._ya = true; ordenarQuincenales(); } }, 3000);
