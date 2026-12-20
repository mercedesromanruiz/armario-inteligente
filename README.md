# Armario inteligente

App web instalable (PWA) para catalogar tu ropa, crear outfits, recibir sugerencias según la ocasión y el tiempo, y llevar un calendario de lo que te pones.

- Funciona sin conexión y se instala en iPhone (Safari → Compartir → Añadir a pantalla de inicio) y en el ordenador (Chrome o Edge → Instalar).
- Los datos se guardan en el propio dispositivo (IndexedDB).
- Opcionalmente se sincronizan con un repositorio **privado** de GitHub, en una carpeta propia de esta app (`armario-inteligente/` por defecto): `armario.json` con prendas, outfits y calendario, y `fotos/` con las imágenes.
- Este repositorio solo contiene el código de la app, nunca datos personales.

## Conectar con GitHub

1. Crea un token en GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens.
2. En *Repository access* elige solo el repositorio privado de datos.
3. En *Permissions* → *Contents*: **Read and write**.
4. En la app: pestaña **Datos** → **Conectar con GitHub**, y rellena usuario, repositorio, carpeta y token.

El token se guarda solo en el dispositivo donde lo escribes. Hay que repetir el paso 4 en cada dispositivo.

## Archivos

- `index.html`, `styles.css`, `app.js`: la app.
- `sw.js`: guarda la app para usarla sin conexión. Al publicar cambios, sube `VERSION`.
- `manifest.webmanifest`, `icons/`: instalación.
- `fonts/`: tipografías Syne e Inter (licencia SIL Open Font License).

## Quitar el fondo de las fotos

Se hace dentro del propio dispositivo con [@imgly/background-removal](https://github.com/imgly/background-removal-js) (licencia AGPL-3.0) y su modelo pequeño, guardado en `vendor/bg/`. La primera vez se descargan unos 65 MB; después funciona sin conexión. Ninguna foto sale del dispositivo para esto.
