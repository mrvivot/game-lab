# GDD: Pong

Estado: borrador | firmado por Manu el <fecha>

## 1. Idea en una frase
Pong clásico en cancha 960×580, con modo vs CPU (tres dificultades) o dos jugadores locales, física con spin y smash, y estadísticas de rallies.

## 2. Qué hace el jugador
- Mueve su paleta (izquierda siempre humano) con W/S (y flechas en modo cpu). En local el jugador 2 usa flechas.
- Arrastra con mouse o toque: en modo cpu el toque/arrastre controla la paleta izquierda en TODA la cancha; en modo local cada mitad controla su paleta (izquierda → P1, derecha → P2).
- Elige modo (cpu o local), dificultad (easy/medium/hard) y puntaje objetivo (5, 7 u 11).
- Espacio o P pausa/reanuda o empieza; R reinicia. M silencia (solo cuando hay sonido).
- Objetivo: llegar al puntaje objetivo antes que el rival. Se cuentan los rallies (golpes seguidos) y se guarda el mejor.

## 3. Reglas (testeables)
- Cancha lógica 960×580. Paletas 14×98, margen 32 px, velocidad 560 px/s, limitadas a [8, 580−98−8]. Pelota radio 10, velocidad base 460, máxima 980.
- Paso de simulación fijo (1/120 s). El azar entra solo por rng con semilla inyectado. Sin Math.random ni Date.now en logic/.
- Contrato de entrada: cada paleta recibe { dir: -1 | 0 | 1 } y/o { objetivoY: number | null }. El táctil/mouse usa objetivoY con suavizado dentro de logic/: y += (objetivo − y) × min(1, dt × 18). Firma del paso: avanzar(estado, entradas, config, rng) con dt = 1/120. En modo cpu la paleta derecha ignora la entrada y la mueve la IA. Las paletas se mueven también durante la cuenta regresiva; la IA solo durante el juego. Si objetivoY no es null, tiene prioridad sobre dir (como el toque sobre el teclado en el prototipo). La cuenta regresiva (3-2-1, 0,44 s por número), el saque tras cada punto y el fin de partida son parte del estado de logic/ (campo fase: cuenta | jugando | terminada); una función crearPartida(config, rng) arma el estado inicial. Pausa = el render no llama al paso (no es fase de logic/).
- Modos: cpu (humano izquierda, CPU derecha) y local. Dificultad cpu: easy / medium / hard. Puntaje objetivo: 5, 7 u 11 (default 7). Defaults: cpu, medium, 7.
- Fases: menú, cuenta regresiva 3-2-1 (0,44 s por número), jugando, pausa (solo render), fin de partida.
- Saque: dirección aleatoria la primera vez (vía rng). Después la pelota sale HACIA QUIEN ANOTÓ el punto. Ángulo de saque aleatorio en ±0,26 rad.
- Rebote en paredes arriba/abajo (invierte vy y clampea la posición al radio).
- Golpe de paleta: el ángulo sale del punto de impacto (offset normalizado × π/3,4); cada golpe suma +34 de velocidad (+78 si es smash: paleta moviéndose a más de 260 px/s Y |offset| > 0,3), con tope en 980. La paleta le da spin según su velocidad (tope ±1,2) que curva la pelota (vy += spin × dt × 165). Spin decae ×0,99^(dt×60) por paso para mantener la misma sensación a 1/120 s que a ~60 fps.
- Punto cuando la pelota sale por completo por un lado. Gana quien llega al puntaje objetivo.
- Se cuentan los rallies (golpes de paleta seguidos) y se guarda el mejor de la partida y el histórico.
- IA de la CPU: cada cierto intervalo (easy 0,24 s / medium 0,14 s / hard 0,06 s) recalcula un objetivo: si la pelota viene hacia ella, predice dónde llegará (con rebotes virtuales en paredes vía predictBallY) + un error aleatorio (easy ±33 / medium ±17 / hard ±6 px); si se aleja, vuelve al centro. Velocidad máxima de la paleta CPU: 320 / 445 / 590 px/s. Soporte de IA en ambos lados (para demo y tests).
- Determinismo: misma semilla + mismas entradas de paleta = misma partida.

## 4. Pantallas y estados
- Menú (TITLE_MENU): configuración (modo, dificultad, puntaje objetivo), estadísticas, botón empezar y volver a la Sala. Demo de fondo CPU vs CPU medium: pulido.
- Cuenta regresiva (COUNTDOWN): 3-2-1 a 0,44 s por número, paletas ya se pueden mover.
- Jugando (PLAYING): cancha, paletas, pelota, HUD de puntaje y rally, controles.
- Pausa (PAUSED): overlay de pausa (el render deja de llamar al paso).
- Fin de partida (GAME_OVER): modal con ganador, estadísticas y botón de revancha / volver.

## 5. Dificultad y balance
Parámetros ajustables:
- Modo: cpu | local (default cpu).
- Dificultad: easy | medium | hard (default medium).
- Puntaje objetivo: 5 | 7 | 11 (default 7).

IA (testeable con seeded RNG):
- Easy: intervalo 0,24 s, error ±33, velocidad paleta 320.
- Medium: intervalo 0,14 s, error ±17, velocidad paleta 445.
- Hard: intervalo 0,06 s, error ±6, velocidad paleta 590.

## 6. Datos que se guardan
- Configuración (modo, dificultad, targetScore) en localStorage con clave `pong_config_v1`.
- Estadísticas (p1Wins, p2Wins, gamesPlayed, bestRally) en localStorage con clave `pong_stats_v1`.
- parseConfig y parseStats tolerantes (JSON inválido o tipos incorrectos → defaults).

## 7. Arte y sonido
Provisorio: formas simples en Canvas 2D (paletas, pelota, línea central). Esquema de color oscuro único, con el estilo del prototipo.
Pulido (último ticket, opcional): estela, chispas, ondas, vibración de pantalla, destello de gol, sonidos (módulo propio de Pong, inspirado en referencia/sala-aistudio/src/pong/sound.ts pero sin importarlo), demo CPU vs CPU de fondo en el menú, interruptor de silencio (M).

## 8. Fuera de alcance de esta versión
- Modo online.
- Power-ups o variantes de reglas.
- IA más avanzada que la predicción con rebotes del prototipo.
- Persistencia de partida en curso (solo config y stats).
- Tema claro/oscuro (la Sala no lo tiene).

## 9. Tickets
1. logic/: tipos, constantes, paso fijo, colisiones, puntaje, IA, config y stats con tests (mediano).
2. render/: canvas, entrada, menú, HUD, cuenta regresiva, pausa, modal de fin, ruta #pong (mediano).
3. pulido (opcional, se activa solo si sobra crédito): sonidos, efectos visuales y demo de fondo.

## 10. Criterio de "terminado"
- Se puede jugar una partida completa vs CPU (las 3 dificultades) y vs local.
- Todas las reglas de la sección 3 pasan tests unitarios en logic/.
- El preview muestra cancha escalada, controles, cuenta regresiva, pausa y fin de partida.
- Config y stats se guardan y restauran.
- Manu firma el playtest en el preview de Vercel.

## Decisiones técnicas (A CONFIRMAR POR MANU)
- Paso fijo de 1/120 s con acumulador en render/. Azar solo por rng inyectado.
- Estructura src/games/pong/logic/ y render/. Ruta #pong en el router de src/main.ts. El menú principal lista Pong.
- Claves localStorage: pong_config_v1 y pong_stats_v1.
- Color oscuro único (sin tema claro).
