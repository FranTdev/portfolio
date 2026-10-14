# Evidencias (imágenes de la bitácora)

Esta carpeta es servida tal cual por Vite (todo lo que está en `public/` se
copia a la raíz del sitio compilado). Aquí viven las capturas, diagramas y
reportes que muestras como evidencia de tu trabajo.

## Cómo agregar imágenes

1. Crea una subcarpeta por publicación usando un slug corto, por ejemplo:
   ```
   public/evidence/owasp-assessment/
   ```
2. Copia ahí tus imágenes con nombres descriptivos y sin espacios
   (usa guiones):
   ```
   public/evidence/owasp-assessment/01-reporte-zap.png
   public/evidence/owasp-assessment/02-payload-xss.png
   ```
3. Referencia las imágenes desde el JSON de la publicación
   (`src/data/es/posts.json` y `src/data/en/posts.json`) usando una ruta
   **relativa, sin slash inicial**:

   ```json
   { "cover": "evidence/owasp-assessment/01-reporte-zap.png" }
   ```

   y dentro del cuerpo Markdown:

   ```
   ![Reporte de ZAP](evidence/owasp-assessment/01-reporte-zap.png)
   ```

## Notas

- No uses rutas que empiecen con `/` (se rompen en GitHub Pages cuando el
  sitio se publica en un subdirectorio del tipo `/portfolio/`). Usa siempre
  `evidence/...`.
- Formatos recomendados: `.png`, `.webp` o `.jpg`. Optimiza las imágenes
  antes de subirlas (por ejemplo con https://squoosh.app) para mantener el
  sitio rápido.
- El archivo `placeholder.svg` se usa como imagen de ejemplo mientras no
  tengas capturas reales; reemplázalo o elimínalo cuando ya no lo necesites.
