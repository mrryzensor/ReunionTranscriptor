# Bitácora — Notas de Reuniones y Productividad

Aplicación web profesional para tomar notas de reuniones en tiempo real, generar bitácoras ejecutivas, extraer puntos clave y tareas pendientes, traducir sesiones a otros idiomas y gestionar productividad.

## Despliegue automático en GitHub Pages

El proyecto ya incluye el flujo automático de GitHub Actions en `.github/workflows/deploy-pages.yml` y la configuración de rutas relativas en `vite.config.ts`.

### Pasos para publicar (solo se hace una vez)

1. Crea un repositorio nuevo en GitHub (por ejemplo, `bitacora-reuniones`).
2. Descarga este proyecto y sube el código a tu rama `main`:

```bash
git init
git add .
git commit -m "Versión inicial de Bitácora"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
git push -u origin main
```

3. En GitHub, abre tu repositorio y ve a **Settings → Pages**.
4. En **Build and deployment → Source**, selecciona **GitHub Actions**.

A partir de ese momento, cada `git push` a `main` compilará y publicará automáticamente tu aplicación en:
`https://TU_USUARIO.github.io/TU_REPOSITORIO/`

### Nota sobre las funciones con servidor (extracción automática y traducción)

GitHub Pages aloja únicamente archivos estáticos:
- El panel de productividad, bitácoras, tareas, exportación Markdown/impresión, guardado local y dictado por voz del navegador funcionan directamente en GitHub Pages.
- Para usar también la extracción automática, traducción multilingüe y transcripción de archivos de audio desde GitHub Pages, despliega el servidor `server.ts` (por ejemplo en Cloud Run, Render o Railway con tu `GEMINI_API_KEY`) y agrega su URL como variable de repositorio en **Settings → Secrets and variables → Actions → Variables** con el nombre `VITE_API_BASE_URL`.
