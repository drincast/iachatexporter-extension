# Backlog de Mejoras Post-Objetivo

Registro de mejoras identificadas durante el desarrollo que **no bloquean la funcionalidad principal** y se implementarán una vez completadas las 7 fases del ROADMAP.

Estas mejoras buscan elevar la calidad del código, la robustez y la experiencia del usuario sin desviar el foco del objetivo actual.

---

## Mejoras Identificadas

### 1. Manifest: separar `service_worker` y `scripts` en el background
- **Estado:** Parcial (2026-12-21). `background.js` ya carga el polyfill con `importScripts()`; queda decidir si se generan manifests separados al publicar.
- **Archivo:** `manifest.json`
- **Descripción:** El campo `background` declara simultáneamente `service_worker` (Chrome) y `scripts` (Firefox). Aunque funciona porque cada navegador ignora el campo del otro, Chrome no carga el polyfill en el Service Worker y las stores podrían rechazar campos no reconocidos.
- **Solución propuesta:** Usar `importScripts()` dentro de `background.js` para cargar el polyfill en Chrome, o generar manifests separados por navegador al empaquetar.
- **Prioridad:** Media

### 2. Exportador: soporte para listas anidadas
- **Nota (2026-12-21):** Confirmado en chats reales. También afecta a los bloques de código dentro de una lista numerada.
- **Archivo:** `content/exporter.js` (casos `ul`, `ol` y `li` de `convertNodeToMarkdown`)
- **Descripción:** Las listas `<ul>` y `<ol>` no manejan anidamiento. Un `<li>` con una sublista se renderiza sin indentación, perdiendo la jerarquía visual en el Markdown generado.
- **Solución propuesta:** Pasar un parámetro de profundidad (`depth`) a `convertNodeToMarkdown` para indentar sublistas.
- **Prioridad:** Media

### 3. Exportador: soporte para imágenes
- **Estado:** Parcial (2026-12-21). El exportador genera la marca `[🖼️ Imagen: alt]` en lugar de un enlace, porque las URLs suelen ser temporales o privadas. Validado con imágenes adjuntas en Claude.ai, imágenes de las respuestas de ChatGPT y una imagen generada por Gemini; faltan las que adjunta el usuario en ChatGPT y Gemini.
- **Archivo:** `content/exporter.js`
- **Descripción:** `convertNodeToMarkdown` no maneja `<img>`. Si el LLM incluye imágenes en su respuesta, se pierden silenciosamente en la exportación.
- **Solución propuesta:** Agregar un caso para `<img>` que genere `![alt](src)` en Markdown.
- **Prioridad:** Baja

### 4. Exportador: espacio extra en código inline
- **Estado:** Resuelto (2026-12-21).
- **Archivo:** `content/exporter.js`
- **Descripción:** El tag `<code>` inline retorna `` `texto` `` con espacios antes y después del backtick, produciendo espacios visibles innecesarios en el Markdown.
- **Solución propuesta:** Eliminar los espacios en el template literal del retorno.
- **Prioridad:** Baja (cosmético)

### 5. Popup: fuente Google Fonts cargada externamente
- **Archivo:** `popup/popup.html` (líneas 14-16)
- **Descripción:** Se carga la fuente "Outfit" desde Google Fonts, lo que requiere conexión a internet y genera una petición externa. Esto contradice el mensaje "Exportado local y privado" del footer.
- **Solución propuesta:** Incluir la fuente como archivo local dentro de la extensión o usar una fuente del sistema.
- **Prioridad:** Baja

### 6. Polyfill: diferencias entre callbacks (Chrome) y Promises (Firefox)
- **Archivo:** `compat/browser-polyfill.js`
- **Descripción:** El polyfill actual (`globalThis.browser = chrome`) funciona porque todas las llamadas a las APIs del navegador usan callbacks (`parseChat()` es asíncrona, pero no llama a esas APIs). Si en el futuro se migra a `.then()` o `async/await`, las APIs de Chrome no devolverán Promises y fallarán silenciosamente.
- **Solución propuesta:** Documentar la limitación o evaluar el uso de `webextension-polyfill` de Mozilla cuando se necesite soporte de Promises.
- **Prioridad:** Baja (no afecta mientras se usen callbacks)
