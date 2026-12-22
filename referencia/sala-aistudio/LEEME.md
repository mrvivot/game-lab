# Referencia: prototipo de AI Studio (solo lectura)

Código exportado de Google AI Studio (React + Tailwind): plataforma "Sala" con Quinto, Viborita, Pong y Fútbol 5.

- Es **referencia**, no código del proyecto. No se importa desde `src/`, no se compila y no tiene tests.
- Sirve para leer reglas, feel y detalles de cada juego al escribir su GDD y al portarlo.
- Los juegos reales se reescriben en `src/games/<juego>/` con `logic/` (puro, testeable) y `render/` (Canvas 2D).
- Quinto ya tiene la lógica separada en `src/game/engine.ts`: se puede portar casi directo. Pong, Viborita y Fútbol 5 tienen la lógica mezclada con React dentro de un solo componente.
- No editar esta carpeta. Si el prototipo cambia, se vuelve a exportar y se reemplaza entera.
