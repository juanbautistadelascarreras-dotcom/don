# Fuente de la app

Copia de respaldo de lo que corre en Apps Script, en el proyecto **DON** de la
cuenta personal. Estos dos archivos **no** son los que sirve GitHub Pages: la
página que se instala en el teléfono es `index.html`, en la raíz del repo.

| Archivo | Dónde va en Apps Script |
|---|---|
| `Codigo.gs` | el archivo `Código.gs` del proyecto |
| `Index.html` | un archivo HTML llamado exactamente `Index` |

Después de pegarlos hay que guardar y redesplegar: **Implementar → Administrar
las implementaciones → el lápiz → Versión: Nueva versión → Implementar**. El
enlace no cambia.

Dos trampas ya pisadas, para no volver a pisarlas:

- `HtmlService.addMetaTag` solo acepta `viewport`, `apple-mobile-web-app-capable`,
  `mobile-web-app-capable` y la verificación de Google. Cualquier otra hace que
  `doGet` falle entero.
- La clave de pareja vive en las propiedades del script, no acá. Borrar el
  proyecto de Apps Script borra la clave y la referencia a la planilla; la
  planilla en sí queda en Drive.
