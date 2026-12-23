# 🗂️ IAChatExporter

**Exporta tus conversaciones de IA a Markdown con un solo clic**

---

## 📌 Descripción

`IAChatExporter` es una extensión ligera para Chrome y Firefox que permite guardar las conversaciones de los principales modelos de IA (Gemini, Claude.ai y ChatGPT) directamente en archivos Markdown, **sin consumir tokens adicionales** ni compartir el contexto entre chats.

---

## ✨ Características

- 🎯 **Soporte** para Gemini, Claude.ai y ChatGPT (en validación; ver `ROADMAP.md`).
- 📄 Generación de archivos **Markdown con front‑matter YAML** listo para usar en herramientas de notas o generación de docs.
- 🛡️ **Sin dependencias externas**: código vanilla JavaScript/HTML/CSS.
- 🖥️ **UI premium**: modo oscuro, micro‑animaciones y diseño responsivo.
- 📦 **Instalación simple**: carga descomprimida (aún no está publicada en las tiendas de extensiones).

---

## 📦 Instalación

1. **Descarga** el código zip o clona el repositorio:
   ```bash
   git clone https://github.com/drincast/iachatexporter-extension.git
   ```
2. Carga la extensión en tu navegador:
   - **Chrome / Chromium:** abre `chrome://extensions/`, habilita **Modo desarrollador**, pulsa **Cargar sin empaquetar** y selecciona la carpeta `iachatexporter-extension`.
   - **Firefox:** abre `about:debugging#/runtime/this-firefox`, pulsa **Cargar complemento temporal** y selecciona el archivo `manifest.json`. En `about:addons` → **IAChatExporter** → **Permisos**, activa las webs de chat si no lo están. Se elimina al cerrar Firefox.
3. ¡Listo! Verás el ícono de la extensión en la barra de herramientas. Si ya tenías un chat abierto, recarga la página (F5).

---

## 🚀 Uso rápido

1. Abre una conversación en **Gemini**, **Claude.ai** o **ChatGPT**.
2. Haz clic en el ícono de la extensión.
3. Comprueba la plataforma detectada y (opcional) escribe etiquetas.
4. Pulsa **Exportar a Markdown**. La página se desplazará sola para cargar los mensajes: no cambies de pestaña hasta que termine.
5. Elige la ubicación del archivo.

El archivo generado incluye:
- Título de la conversación.
- Fecha de la exportación.
- Fuente del modelo.
- Front‑matter YAML con etiquetas.
- Mensajes del usuario y del asistente formateados.
- Marcas donde había imágenes (`[🖼️ Imagen: descripción]`) o archivos (`[📎 Archivo: nombre]`). Los archivos en sí no se descargan.
- Un aviso `⚠️` al principio si se detecta que falta contenido.

---

## 🤝 Contribuir

Las contribuciones son bienvenidas. Sigue estos pasos:
1. Crea una rama `feature/descripcion`.
2. Haz tus cambios siguiendo las **convenciones de código** del proyecto (camelCase, comentarios en español, etc.).
3. Envía un **pull request** describiendo la mejora.

---

## 📄 Licencia

Este proyecto está licenciado bajo la **Apache License 2.0**. Consulta el archivo `LICENSE` para más detalles.

---

## 🙏 Agradecimientos

Gracias a la comunidad de desarrollo de extensiones y a los usuarios que prueban la herramienta. ¡Esperamos que te sea útil!
