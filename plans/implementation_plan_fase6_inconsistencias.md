# Validación, Fase 6 y actualización de documentación

## Context
El proyecto lleva parado desde el 13-jun-2026. `dev` tiene los parsers de Claude y ChatGPT, pero la Fase 5 solo se probó en Chromium con un chat de texto, y la Fase 6 (contenido perdido e imágenes en Claude) está sin empezar. Tras 6 meses, los selectores pueden haber cambiado. Además, parte de la documentación no refleja el estado real.

Resultado esperado: exportaciones completas en Gemini, Claude y ChatGPT, con marca de imágenes, y documentación al día.

## Pasos

### 0. Preparación
- Trabajar en `dev`. Ejecutar `worklog.ps1 start "Claude Code" "claude-opus-5-6"`.
- Copiar este plan a `plans/implementation_plan_fase6_inconsistencias.md` (regla de `AGENTS.md`).

### 1. Validación inicial (requiere al usuario, con sus sesiones iniciadas)
- Cargar la extensión en Chrome y exportar un chat por plataforma que incluya código con líneas en blanco, listas, una tabla e imágenes.
- Comparar cada `.md` con el chat y anotar lo que falta.
- En Claude y ChatGPT, ejecutar en la consola un snippet de solo lectura que preparo yo: cuenta los elementos por selector, los `.grid` por mensaje, las coincidencias anidadas y las imágenes con sus contenedores. No devuelve el texto del chat.
- **Los cambios de selectores del paso 2 se ajustan a este resultado**, no a suposiciones.

### 2. Parsers
- `parsers/claude.js`: hipótesis a confirmar: la línea 65 toma solo el primer `.grid` y descarta el resto. Si se confirma, usar el mensaje completo, descartar coincidencias anidadas para no duplicar y cubrir las imágenes que estén fuera del nodo de texto. Quitar el comentario obsoleto de "stub".
- `parsers/chatgpt.js`: la línea 57 tiene el mismo patrón (primer nodo de contenido). Corregir si la validación muestra pérdidas o imágenes fuera de él.
- `parsers/gemini.js`: tocar solo si sus selectores fallan.

### 3. Exportador (`content/exporter.js`)
- **Imágenes:** añadir el caso `img` en `convertNodeToMarkdown` → `[🖼️ Imagen: alt]`, o `[🖼️ Imagen]` sin alt. Se usa una marca y no `![alt](src)` porque las URLs de los chats suelen ser temporales o privadas. Omitir iconos y avatares según lo visto en el paso 1.
- **Botones:** ignorar `button`, para que al usar el mensaje completo no se cuele texto de la interfaz. Verificar que no envuelva imágenes; si las envuelve, conservar solo la imagen.
- **Código:** la línea 54 colapsa líneas en blanco también dentro de los bloques. Aplicarlo solo fuera de ellos.
- **Tablas:** la línea 198 debe leer `th, td` para no desplazar columnas.

### 4. Descarga en Chrome (`background.js`)
- Al inicio, si `browser` no existe y hay `importScripts`, cargar `compat/browser-polyfill.js` (solución ya propuesta en el punto 1 del backlog). Firefox no cambia.

### 5. Documentación
- `AGENTS.md`: fases alineadas con `ROADMAP.md` (7 fases), árbol de carpetas con `compat/`, `plans/` y `scripts/`, y `plan` → `plans`.
- `README.md`: soporte real de las tres plataformas, quitar la Chrome Web Store como vía disponible, y en Firefox usar `about:debugging` → "Cargar complemento temporal".
- `plans/backlog_improvements.md`: marcar lo resuelto y corregir "6 fases".
- `ROADMAP.md` y `DEVLOG.md`: marcar **solo lo verificado** y añadir la entrada de la sesión.
- Cerrar con `worklog.ps1 end "<resumen>"`.

## Fuera de alcance
Fase 7 (iconos, UI, publicación), listas anidadas, fuente local y PR a `main`. Commit y push solo si el usuario lo pide.

## Verificación
1. **Exportador aislado:** página HTML temporal en el scratchpad que carga `exporter.js` con casos fijos (código con varias líneas en blanco, tabla con `th` en filas, imagen con y sin alt, botón, elementos ocultos) y compara la salida. No hay Node instalado, así que se abre en el navegador.
2. **Real en Chrome:** repetir las exportaciones del paso 1 y comprobar que el número y orden de mensajes coincide, sin duplicados ni texto de botones.
3. **Real en Firefox:** lo mismo con un complemento temporal, comprobando la descarga.
4. Si alguna plataforma o navegador no se puede probar, queda pendiente en `ROADMAP.md`.
