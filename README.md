# Papelitos 🛍️

Meté opciones en una bolsa y sacá una al azar.

Es una app web instalable (PWA) inspirada en *Draw from a paper bag*, pero con una
interfaz pensada de cero y resolviendo lo que más se le critica a esa app. Funciona sin
internet, guarda todo en el teléfono y no tiene publicidad ni cuentas.

![Pantallas de Papelitos](docs/capturas.png)

## Qué hace

**Bolsas de papelitos**
- Tantas bolsas como quieras («¿Qué comemos hoy?», «Rifa del cumple», «Quién lava»…).
- Agregás opciones de a una, o pegás una lista y se carga un papelito por línea.
  También se puede importar o exportar un `.txt`.
- Cada papelito se puede editar, y ponerle **copias**: con 3 copias tiene el triple de chances.
- **Devolver a la bolsa** (sí/no):
  - *No*: lo que sale queda **afuera**, en orden (1º, 2º, 3º…). Ideal para rifas o para
    no repetir. Podés volver a meter uno puntual o todos.
  - *Sí*: cada papelito vuelve adentro apenas sale.
- Sacar **varios a la vez** (por ejemplo, 3 ganadores).
- Animación corta de la bolsa (se puede saltear tocando de nuevo), vibración y botón
  **Compartir** el resultado.
- **Historial** de todo lo que fue saliendo, y **deshacer** al borrar.

**Sorteo de números**
- Rango desde/hasta, cuántos números, con o sin repetición.
- **Modo bingo**: recuerda los números que ya salieron entre un sorteo y otro.
- Atajos: dado, 2 dados, 1 a 10, 1 a 100, bingo 1 a 90.

**Además**
- Funciona offline (service worker) y se instala como app en Android.
- Modo oscuro automático.
- Copia de seguridad: exportar/restaurar todas las bolsas en un `.json`.
- El azar usa `crypto.getRandomValues` sin sesgo: todos los papelitos tienen
  exactamente las mismas chances.

## En qué me basé

| App | Qué tomé |
| --- | --- |
| *Draw from a paper bag* (Android) | La metáfora de la bolsa y el papelito, sorteos de varios ganadores, importar `.txt`, sorteo de números. Sus reseñas se quejan de animación lenta, de perder lo cargado al cerrar y de no poder repetir ni editar opciones: acá todo eso está resuelto. |
| *Random Name Picker* (RandomAppsInc, Android, open source) | Elegir **con o sin reposición**, historial de resultados, varias listas guardadas. |
| *Wheel of Names* / *Picker Wheel* | Opciones con más peso (acá: copias del papelito) y compartir el resultado. |
| *Out of the Hat*, *Random Drawer* (iOS) | Quitar al ganador de la lista y seguir sacando, sin tener que reiniciar. |

## Instalarla en el celular

1. Publicala con GitHub Pages (gratis). En el repo: **Settings → Pages → Source: GitHub Actions**.
   El workflow `.github/workflows/pages.yml` corre los tests y la publica en cada push a `main`.
2. Abrí la URL (`https://<usuario>.github.io/draw-from-a-paper-bag-clone/`) en Chrome del celular.
3. Tocá **Instalar** en el aviso de la app, o desde el menú ⋮ → **Agregar a la pantalla principal**.

Queda con su ícono y abre como cualquier app, aunque no tengas señal.

## Desarrollo

No necesita dependencias ni compilación: es HTML, CSS y JavaScript (módulos ES).

```bash
npm start   # servidor local en http://localhost:8080
npm test    # tests de la lógica (node:test, Node 20+)
```

```
index.html            estructura de la página
css/styles.css        estilos (tokens de color, claro/oscuro)
js/app.js             interfaz: pantallas, animación, eventos
js/bag.js             lógica de la bolsa (sin DOM, testeada)
js/numbers.js         lógica del sorteo de números (sin DOM, testeada)
js/random.js          azar criptográfico sin sesgo
js/storage.js         guardado en el teléfono (localStorage)
sw.js                 service worker para usarla offline
manifest.webmanifest  datos para instalarla
fonts/                Caveat (letra manuscrita de los papelitos, licencia OFL)
icons/                íconos de la app
tests/                tests unitarios
```

Si cambiás archivos de la app, subí la versión de `CACHE` en `sw.js` para que los
teléfonos que ya la tienen instalada bajen la nueva.

## Ideas para más adelante

- Agitar el teléfono para sacar un papelito.
- Armar equipos: repartir los papelitos en N grupos.
- Plantillas listas (cara o ceca, sí/no, días de la semana).
