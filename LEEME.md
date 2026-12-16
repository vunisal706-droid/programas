# Programas del cole · puesta en marcha

App en `https://vunisal706-droid.github.io/central/programas/`. Usa el proyecto de Firebase
`gestorpt-7946b` (las mismas cuentas IdEA que Gestor PT y Refuerzo), en la rama `programas/`.

## Cuentas de monitores (Authentication → Users → Add user)
Los usuarios y las contraseñas no se escriben aquí, porque este repositorio es público. Están en Firebase → Authentication → Users.

Cada grupo se asigna a su monitor en «Editar grupo → Acceso a la app».

## Reglas de Firebase
Realtime Database → Reglas. Sustituye el bloque `"programas"` por este (o añádelo junto a `"refuerzo"`, con su coma):

Los `CORREO_…` son de muestra: las reglas de verdad están en Firebase.

```json
"programas": {
  ".read":  "auth != null && (auth.token.email == 'CORREO_VICTOR' || auth.token.email == 'CORREO_MARIA' || auth.token.email == 'CORREO_ENCARNA' || auth.token.email == 'CORREO_MIRIAM' || auth.token.email == 'CORREO_CRISTINA')",
  ".write": "auth != null && (auth.token.email == 'CORREO_VICTOR' || auth.token.email == 'CORREO_MARIA' || auth.token.email == 'CORREO_ENCARNA' || auth.token.email == 'CORREO_MIRIAM' || auth.token.email == 'CORREO_CRISTINA')",
  "cursos": { "$c": {
    "grupos":   { ".read": "auth != null && (auth.token.email == 'CORREO_VICTOR' || auth.token.email == 'CORREO_MARIA' || auth.token.email == 'CORREO_ENCARNA' || auth.token.email == 'CORREO_MIRIAM' || auth.token.email == 'CORREO_CRISTINA' || auth.token.email == 'CORREO_SANDRA' || auth.token.email == 'CORREO_NURIA' || auth.token.email == 'CORREO_MANOLO')" },
    "sesiones": { ".read": "auth != null && (auth.token.email == 'CORREO_VICTOR' || auth.token.email == 'CORREO_MARIA' || auth.token.email == 'CORREO_ENCARNA' || auth.token.email == 'CORREO_MIRIAM' || auth.token.email == 'CORREO_CRISTINA' || auth.token.email == 'CORREO_SANDRA' || auth.token.email == 'CORREO_NURIA' || auth.token.email == 'CORREO_MANOLO')", ".write": "auth != null && (auth.token.email == 'CORREO_VICTOR' || auth.token.email == 'CORREO_MARIA' || auth.token.email == 'CORREO_ENCARNA' || auth.token.email == 'CORREO_MIRIAM' || auth.token.email == 'CORREO_CRISTINA' || auth.token.email == 'CORREO_SANDRA' || auth.token.email == 'CORREO_NURIA' || auth.token.email == 'CORREO_MANOLO')" },
    "informes": { ".read": "auth != null && (auth.token.email == 'CORREO_VICTOR' || auth.token.email == 'CORREO_MARIA' || auth.token.email == 'CORREO_ENCARNA' || auth.token.email == 'CORREO_MIRIAM' || auth.token.email == 'CORREO_CRISTINA' || auth.token.email == 'CORREO_SANDRA' || auth.token.email == 'CORREO_NURIA' || auth.token.email == 'CORREO_MANOLO')", ".write": "auth != null && (auth.token.email == 'CORREO_VICTOR' || auth.token.email == 'CORREO_MARIA' || auth.token.email == 'CORREO_ENCARNA' || auth.token.email == 'CORREO_MIRIAM' || auth.token.email == 'CORREO_CRISTINA' || auth.token.email == 'CORREO_SANDRA' || auth.token.email == 'CORREO_NURIA' || auth.token.email == 'CORREO_MANOLO')" }
  } }
}
```

## Reuniones públicas (calendario y Tablón)
Añade también este bloque junto a `"programas"` para que las reuniones marcadas salgan en el calendario del profesorado y en el Tablón (solo fecha, hora y tipo; sin alumnado ni acuerdos):

```json
"programas_publico": {
  ".read": true,
  ".write": "auth != null && (auth.token.email == 'CORREO_VICTOR' || auth.token.email == 'CORREO_MARIA' || auth.token.email == 'CORREO_ENCARNA' || auth.token.email == 'CORREO_MIRIAM' || auth.token.email == 'CORREO_CRISTINA')"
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
  ".read":  "auth != null && (auth.token.email === 'CORREO_NURIA' || auth.token.email === 'CORREO_ESTHERYSLA' || auth.token.email === 'CORREO_MERCEDES')",
  ".write": "auth != null && (auth.token.email === 'CORREO_NURIA' || auth.token.email === 'CORREO_ESTHERYSLA' || auth.token.email === 'CORREO_MERCEDES')"
}
```
(Dirección ya lee y escribe por la regla de `"programas"`. Reglas publicadas así el 9/12/2026: Nuria pasa lista del comedor y Esther del aula matinal.)
Datos: `apertura/<comedor|matinal>/alumnos` (solo siglas y curso) y `apertura/<servicio>/dias/<fecha>`. Los nombres completos solo en el dispositivo.
