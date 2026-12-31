# Boomath

Videojuego arcade de cálculo mental en un mundo 3D de bloques. Cada alienígena lleva una operación: busca su resultado en el suelo, estámpalo en tu bomba y hazla explotar cerca de él. Funciona en ordenador, tableta y móvil, sin instalar nada.

## Cómo jugar

1. Escribe un apodo y elige personaje, edad, dificultad y operaciones.
2. Pisa el número azul que resuelve la operación de un alienígena. Hasta los 8 años se lleva 1; desde los 9, hasta 3. Con las manos llenas, párate sobre un número para cambiarlo por el que tienes cargado.
3. Pon la bomba cerca y aléjate de las casillas rojas. Caen todos los que tengan ese resultado. Los demás alienígenas alcanzados se cabrean y van a por ti unos segundos.
4. Los monstruos grises, sin operación, caen con cualquier bomba. Una bomba sin número solo aturde a los alienígenas con operación.
5. Rompe bloques y cofres para conseguir mejoras. El nivel acaba al derrotarlos a todos.
6. Cada 5 niveles hay un jefe: esquiva y lánzale la bomba correcta antes de que acabe el tiempo.

Los niveles no se acaban nunca: cada uno se genera al azar, la dificultad sube cada vez más despacio y, tras el sexto planeta, vuelven con otros colores.

| Acción | Ordenador | Móvil y tableta |
|---|---|---|
| Moverse | Flechas o WASD | Joystick |
| Poner bomba | Espacio | Botón BOMBA |
| Cargar un número | 1, 2, 3 o clic | Tocar el número |
| Bomba sin número | 0 o clic en el cargado | Tocar el número cargado |
| Bombas del jefe | Z X C V B o clic | Tocar la bomba |
| Detonar a distancia | E | Botón ¡Pum! |
| Pausa | P o Escape | Botón de pausa |
| Quitar o poner la música | M | En la pausa o en «Música y sonido» |

La edad decide las operaciones, los números que se llevan y el daño. La dificultad decide cuántos monstruos hay, su velocidad, el tiempo, lo parecidos que son los resultados falsos y cuánto dura el cabreo.

## Ejecutar en local

Hace falta un servidor, porque los módulos de JavaScript no cargan abriendo el archivo directamente. Con Node:

```
node tools/servidor.mjs
```

Abre http://localhost:8080. También vale `python -m http.server 8080`. Pruebas: `npm test`.

## Publicar en Cloudflare Pages

1. Sube el repositorio a GitHub.
2. En el panel de Cloudflare, entra en **Workers & Pages → Create application**, sigue el enlace a **Pages** y elige **Import an existing Git repository**.
3. Selecciona el repositorio y rellena: sin framework, **Build command** `exit 0` y **Build output directory** `/`.

No hay compilación, dependencias ni claves. Cada cambio en la rama principal se publica solo.

**Dominio propio** (cuando boomath.com esté comprado): añade el dominio a la misma cuenta de Cloudflare, apunta sus servidores DNS a los de Cloudflare y, en el proyecto de Pages, usa **Custom domains → Set up a custom domain**.

## Estructura

- `js/config.js`: vidas, puntos, tiempos, velocidades y demás ajustes.
- `js/math/`: operaciones y dificultad por edad y nivel.
- `js/game/`: reglas (arena, alienígenas, bombas, jefe, puntuación), sin dibujo.
- `js/render/`: motor 3D de cajas en WebGL 2, personajes y planetas.
- `js/ui/`, `js/core/`: interfaz, controles y sonido.
- `js/core/music.js`: música original generada por código: un tema por planeta, otro para la portada y otro para el jefe.
- `js/storage/ranking.js`: ranking local, separado por edad, dificultad y operaciones. Para uno online con Cloudflare Workers y D1, crea otra clase con `save`, `list` y `standing`, y cámbiala en `js/main.js`.

Las puntuaciones, el apodo y la última partida se guardan solo en el navegador del dispositivo.
