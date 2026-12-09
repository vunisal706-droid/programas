# Programas del cole · puesta en marcha

App en `https://vunisal706-droid.github.io/central/programas/`. Usa el proyecto de Firebase
`gestorpt-7946b` (las mismas cuentas IdEA que Gestor PT y Refuerzo), en la rama `programas/`.

## Cuentas de monitores (Authentication → Users → Add user)
| Persona | Correo | Contraseña |
|---|---|---|
| Sandra | `proa.sandra@capitulaciones.local` | `proa.sandra` |
| Nuria | `proa.nuria@capitulaciones.local` | `proa.nuria` |
| Manolo | `proa.manolo@capitulaciones.local` | `proa.manolo` |
| Esther Ysla (Aula matinal) | `proa.estherysla@capitulaciones.local` | `proa.estherysla` |
| Mercedes | `proa.mercedes@capitulaciones.local` | `proa.mercedes` |

En la app entran con el usuario `proa.sandra`, `proa.nuria` o `proa.manolo`. Cada grupo se asigna a su monitor en «Editar grupo → Acceso a la app».

## Reglas de Firebase
Realtime Database → Reglas. Sustituye el bloque `"programas"` por este (o añádelo junto a `"refuerzo"`, con su coma):

```json
"programas": {
  ".read":  "auth != null && (auth.token.email == 'vunisal706@capitulaciones.local' || auth.token.email == 'mrodrod323@capitulaciones.local' || auth.token.email == 'emunrom369@capitulaciones.local' || auth.token.email == 'mromrod681@capitulaciones.local' || auth.token.email == 'cmolmar422@capitulaciones.local')",
  ".write": "auth != null && (auth.token.email == 'vunisal706@capitulaciones.local' || auth.token.email == 'mrodrod323@capitulaciones.local' || auth.token.email == 'emunrom369@capitulaciones.local' || auth.token.email == 'mromrod681@capitulaciones.local' || auth.token.email == 'cmolmar422@capitulaciones.local')",
  "cursos": { "$c": {
    "grupos":   { ".read": "auth != null && (auth.token.email == 'vunisal706@capitulaciones.local' || auth.token.email == 'mrodrod323@capitulaciones.local' || auth.token.email == 'emunrom369@capitulaciones.local' || auth.token.email == 'mromrod681@capitulaciones.local' || auth.token.email == 'cmolmar422@capitulaciones.local' || auth.token.email == 'proa.sandra@capitulaciones.local' || auth.token.email == 'proa.nuria@capitulaciones.local' || auth.token.email == 'proa.manolo@capitulaciones.local')" },
    "sesiones": { ".read": "auth != null && (auth.token.email == 'vunisal706@capitulaciones.local' || auth.token.email == 'mrodrod323@capitulaciones.local' || auth.token.email == 'emunrom369@capitulaciones.local' || auth.token.email == 'mromrod681@capitulaciones.local' || auth.token.email == 'cmolmar422@capitulaciones.local' || auth.token.email == 'proa.sandra@capitulaciones.local' || auth.token.email == 'proa.nuria@capitulaciones.local' || auth.token.email == 'proa.manolo@capitulaciones.local')", ".write": "auth != null && (auth.token.email == 'vunisal706@capitulaciones.local' || auth.token.email == 'mrodrod323@capitulaciones.local' || auth.token.email == 'emunrom369@capitulaciones.local' || auth.token.email == 'mromrod681@capitulaciones.local' || auth.token.email == 'cmolmar422@capitulaciones.local' || auth.token.email == 'proa.sandra@capitulaciones.local' || auth.token.email == 'proa.nuria@capitulaciones.local' || auth.token.email == 'proa.manolo@capitulaciones.local')" },
    "informes": { ".read": "auth != null && (auth.token.email == 'vunisal706@capitulaciones.local' || auth.token.email == 'mrodrod323@capitulaciones.local' || auth.token.email == 'emunrom369@capitulaciones.local' || auth.token.email == 'mromrod681@capitulaciones.local' || auth.token.email == 'cmolmar422@capitulaciones.local' || auth.token.email == 'proa.sandra@capitulaciones.local' || auth.token.email == 'proa.nuria@capitulaciones.local' || auth.token.email == 'proa.manolo@capitulaciones.local')", ".write": "auth != null && (auth.token.email == 'vunisal706@capitulaciones.local' || auth.token.email == 'mrodrod323@capitulaciones.local' || auth.token.email == 'emunrom369@capitulaciones.local' || auth.token.email == 'mromrod681@capitulaciones.local' || auth.token.email == 'cmolmar422@capitulaciones.local' || auth.token.email == 'proa.sandra@capitulaciones.local' || auth.token.email == 'proa.nuria@capitulaciones.local' || auth.token.email == 'proa.manolo@capitulaciones.local')" }
  } }
}
```

## Reuniones públicas (calendario y Tablón)
Añade también este bloque junto a `"programas"` para que las reuniones marcadas salgan en el calendario del profesorado y en el Tablón (solo fecha, hora y tipo; sin alumnado ni acuerdos):

```json
"programas_publico": {
  ".read": true,
  ".write": "auth != null && (auth.token.email == 'vunisal706@capitulaciones.local' || auth.token.email == 'mrodrod323@capitulaciones.local' || auth.token.email == 'emunrom369@capitulaciones.local' || auth.token.email == 'mromrod681@capitulaciones.local' || auth.token.email == 'cmolmar422@capitulaciones.local')"
}
```

## Datos
`programas/cursos/<2026-27>/` → hechos (plazos), grupos, sesiones, reuniones, palancas, retos, informes y cotejo.
El alumnado se guarda solo por siglas.

Los plazos (`plazos.js`) se copian de la Agenda del Equipo Directivo; las palancas (`palancas.js`) del Plan de Actividades Palanca 2026/27.

## Plan de Apertura (Comedor y Aula matinal)
Quién pasa lista lo elige Dirección en la app («Quién pasa lista», `apertura/_resp`); sin elegir, queda pendiente. Esa persona tiene que estar en esta regla. Añade dentro de `"cursos": { "$c": {` (junto a `"grupos"`, con su coma):

```json
"apertura": {
  ".read":  "auth != null && (auth.token.email === 'proa.nuria@capitulaciones.local' || auth.token.email === 'proa.estherysla@capitulaciones.local' || auth.token.email === 'proa.mercedes@capitulaciones.local')",
  ".write": "auth != null && (auth.token.email === 'proa.nuria@capitulaciones.local' || auth.token.email === 'proa.estherysla@capitulaciones.local' || auth.token.email === 'proa.mercedes@capitulaciones.local')"
}
```
(Dirección ya lee y escribe por la regla de `"programas"`. Reglas publicadas así el 9/12/2026: Nuria pasa lista del comedor y Esther del aula matinal.)
Datos: `apertura/<comedor|matinal>/alumnos` (solo siglas y curso) y `apertura/<servicio>/dias/<fecha>`. Los nombres completos solo en el dispositivo.
