# fran@crt

Mi terminal personal: un monitor de tubo en el navegador.

```bash
npm install
npm run dev      # desarrollo
npm run build    # genera dist/
```

- `src/fs.js`: el contenido. Las carpetas, archivos y enlaces que se exploran con `ls`, `cd`, `cat` y `open`.
- `src/main.js`: la terminal (comandos, arranque, historial, autocompletado).
- `src/crt.css`: la carcasa y los efectos del tubo (scanlines, brillo, encendido/apagado).

Cada push a `main` se despliega en GitHub Pages (`.github/workflows/deploy.yml`).
