# Boomath

Videojuego arcade de cálculo mental en un mundo 3D de bloques. Resuelve la operación de un alienígena, carga tu bomba con el resultado y hazla explotar cerca de él. Funciona en ordenador, tableta y móvil, sin instalar nada.

## Cómo jugar

1. Escribe un apodo y elige personaje, edad y operaciones.
2. Apunta a un alienígena y resuelve su operación: el tiempo se ralentiza unos segundos.
3. Pon la bomba cargada cerca y aléjate de las casillas rojas. Caen todos los que tengan ese resultado. Tiemblan y van despacio; los demás te persiguen.
4. Rompe bloques y cofres para conseguir mejoras.
5. Cada 5 niveles hay un jefe: esquiva y lánzale la bomba correcta antes de que acabe el tiempo.

| Acción | Ordenador | Móvil y tableta |
|---|---|---|
| Moverse | Flechas o WASD | Joystick |
| Poner bomba | Espacio | Botón BOMBA |
| Apuntar | Clic, Tab o Q | Tocar al alienígena |
| Responder | Números e Intro, o Z X C V | Tocar la respuesta |
| Bombas del jefe | Z X C V B o clic | Tocar la bomba |
| Detonar a distancia | E | Botón ¡Pum! |
| Pausa | P o Escape | Botón de pausa |

## Ejecutar en local

Hace falta un servidor, porque los módulos de JavaScript no cargan abriendo el archivo directamente. Con Node:

```
node tools/servidor.mjs
```

Abre http://localhost:8080. También vale `python -m http.server 8080`. Pruebas: `npm test`.

## Publicar en GitHub Pages

1. Sube el repositorio a GitHub.
2. En **Settings → Pages**, elige **Deploy from a branch**, rama `main`, carpeta `/ (root)`.

No hay compilación ni dependencias: se publica tal cual.

## Estructura

- `js/config.js`: vidas, puntos, tiempos, velocidades y demás ajustes.
- `js/math/`: operaciones y dificultad por edad y nivel.
- `js/game/`: reglas (arena, alienígenas, bombas, jefe, puntuación), sin dibujo.
- `js/render/`: motor 3D de cajas en WebGL 2, personajes y planetas.
- `js/ui/`, `js/core/`: interfaz, controles y sonido.
- `js/storage/ranking.js`: ranking local. Para uno online, crea otra clase con `save`, `list` y `standing`, y cámbiala en `js/main.js`.

Las puntuaciones y el apodo se guardan solo en el navegador del dispositivo.
