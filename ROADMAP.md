# ROADMAP - IAChatExporter

Plan general de desarrollo y progreso del proyecto.

## Checklist de Fases

- [x] **Fase 1 — Estructura base + git ini + parser Gemini (~3 sesiones)**
  - [x] Crear la estructura de carpetas y archivos base
  - [x] Crear documentación inicial (`AGENTS.md`, `ROADMAP.md`, `DEVLOG.md`)
  - [x] Configurar `manifest.json` inicial
  - [x] Inicialización del repositorio Git
  - [x] Investigación y desarrollo de selectores para el parser de Gemini (`parsers/gemini.js`)
  - [x] Integración del parser de Gemini en el script de contenido (`content/content.js`)
- [x] **Fase 2 — Exportador y descarga (~2 sesiones)**
  - [x] Desarrollo de la lógica genérica de parseo (`content/parser.js`)
  - [x] Desarrollo del exportador a Markdown (`content/exporter.js`)
  - [x] Implementación de la descarga local del archivo `.md`
  - [x] Creación de interfaz básica en el popup (`popup/popup.html`, `popup/popup.js`, `popup/popup.css`)
- [x] **Fase 3 — Compatibilidad Firefox (~1 sesión)**
  - [x] Revisión de compatibilidad de API de Chrome/Firefox (`browser` vs `chrome`)
  - [x] Pruebas y ajustes del manifest para Firefox
  - [x] Solución de error en Firefox (Blob URLs) y fallback Base64 en Chrome (Service Worker)
- [x] **Fase 4 — Soporte Claude.ai (~2 sesiones)**
  - [x] Investigación de selectores de DOM para Claude.ai
  - [x] Desarrollo del parser específico para Claude.ai (`parsers/claude.js`)
- [ ] **Fase 5 — Soporte ChatGPT (~2 sesiones)**
  - [x] Investigación de selectores de DOM para ChatGPT
  - [x] Desarrollo del parser específico para ChatGPT (`parsers/chatgpt.js`)
  - [x] Adaptación del parser a la nueva interfaz de ChatGPT y carga completa de chats largos
  - [x] Validación en Chromium con listas, tablas y citas
  - [x] Validación en Chromium con bloques de código
  - [ ] Validar imágenes y archivos subidos por el usuario (Edge, Chrome y Firefox)
  - [x] Validación en Firefox con texto, listas, tablas y código
  - [ ] Excluir de la exportación la propaganda que ChatGPT añade al final de las respuestas
- [ ] **Fase 6 — Solución de inconsistencias en los chats (~1 sesión)**
  - [x] Resolver omisión de partes de la conversación en chats de Claude.ai
  - [x] Añadir indicador de presencia de imágenes en exportación de Claude.ai
  - [x] Eliminar textos de interfaz en la exportación de Gemini
  - [x] Revalidar Claude.ai en la web tras compartir el código de recorrido con ChatGPT
  - [x] Recuperar bloques de código y fórmulas que se pierden en algunos chats de Gemini
  - [x] Confirmar en la web que ChatGPT no mezcla mensajes al cambiar de chat sin recargar
  - [x] Validar Claude.ai en Firefox
  - [x] Avisar en el archivo cuando un mensaje sale sin contenido
  - [ ] Confirmar en la web que Gemini exporta los mensajes del usuario de una sola línea (Edge, Chrome y Firefox)
  - [ ] Validar en Chrome las tres plataformas (hasta ahora probadas en Edge y Firefox)
- [ ] **Fase 7 — Pulido final (~1 sesión)**
  - [ ] Optimización de selectores y control de errores
  - [ ] Diseño final de iconos y UI del popup
  - [ ] Pruebas de extremo a extremo y preparación para publicación
