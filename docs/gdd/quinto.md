# GDD: Quinto

Estado: firmado por Manu el 2026-12-21

## 1. Idea en una frase
Cinco en raya en un tablero grande (12, 15 o 19), con modo vs CPU (tres dificultades) o dos jugadores locales, pistas, deshacer, detección de amenazas y zoom.

## 2. Qué hace el jugador
- Clic (o toque) en una casilla vacía para colocar su ficha (X u O).
- Elige modo (CPU o local), dificultad, tamaño de tablero (12/15/19) y qué marca juega el humano (X siempre mueve primero).
- Puede deshacer, pedir pista, reiniciar, mutear sonido, cambiar tema claro/oscuro y hacer zoom del tablero (+, - y 0).
- Atajos de teclado: z deshacer, h pista, r reiniciar, m mute, Esc cierra el modal.
- Objetivo: formar 5 o más en raya (horizontal, vertical o diagonal). Gana quien lo logra; empate si el tablero se llena sin ganador.

## 3. Reglas (testeables)
- El tablero es de tamaño N×N (12, 15 o 19; default 15) y empieza vacío. X siempre mueve primero.
- Solo se puede colocar en casillas vacías; colocar en ocupada no hace nada.
- Después de cada jugada se chequea si hay 5 o más consecutivas en alguna de las 4 direcciones desde la última ficha. Si hay, gana ese jugador y se termina la partida.
- Si el tablero queda lleno sin ganador, es empate.
- En modo CPU, la IA juega automáticamente cuando es su turno (con un delay corto).
- En tablero vacío, la primera jugada de la CPU es el centro (fila y columna ⌊N/2⌋).
- La IA prioriza: ganar inmediatamente, bloquear victoria del rival, luego patrones de 4/3 abiertos, tenedores y centro.
- IA fácil: si existe jugada ganadora o de bloqueo inmediato, la juega el 72% de las veces; si no, elige al azar entre las 5 mejores.
- IA media: si la mejor jugada vale >= 500.000, la juega; si no, elige al azar entre hasta 3 jugadas con puntaje >= 88% del mejor.
- IA difícil: si hay victoria o bloqueo inmediato, lo juega; si no, evalúa las 8 mejores con una respuesta del rival (puntaje combinado = score - 0.58 × peor respuesta).
- La IA recibe un generador aleatorio inyectable (seeded RNG).
- Una amenaza es una línea de exactamente 4 con al menos un extremo abierto: tipo "four" (un extremo abierto) u "open-four" (ambos abiertos).
- El deshacer revierte 2 jugadas cuando es el turno del humano (la CPU ya respondió); revierte 1 si la CPU todavía está pensando.
- La pista muestra la mejor jugada según la IA en dificultad difícil para el jugador actual.
- La pista solo se puede pedir en turno del humano y mientras la CPU no está pensando.

## 4. Pantallas y estados
- Menú inicial (TITLE_MENU): configuración (modo, dificultad, tamaño, marca del humano), estadísticas, botones de tema/sonido, empezar o volver a la Sala.
- Juego (PLAYING): tablero interactivo con zoom (+, - y 0), barra superior (volver a Sala, título, configurar, deshacer, pista, sonido, nueva partida), panel lateral (tamaño/modo, tiempo, turno actual, amenazas si las hay, historial de jugadas).
- Fin de partida (GAME_OVER): resalta la línea ganadora o indica empate, modal de resumen, confeti si hay ganador. Se puede cerrar el modal y seguir viendo el tablero.

## 5. Dificultad y balance
Parámetros ajustables:
- Tamaño de tablero: 12, 15 o 19 (default 15).
- Dificultad CPU: easy / medium / hard (default medium).
- Marca del humano: X u O (X siempre mueve primero; default X).
- Modo: cpu o local (default cpu).

Comportamiento de la IA (testeable, con seeded RNG):
- Easy: 72% de las veces juega la jugada ganadora/bloqueo si existe; si no, elige al azar entre las 5 mejores.
- Medium: juega la mejor si vale >= 500.000; si no, elige al azar entre hasta 3 con puntaje >= 88% del mejor.
- Hard: juega victoria/bloqueo inmediato si existe; si no, evalúa las 8 mejores con respuesta del rival (score - 0.58 × peor respuesta).

## 6. Datos que se guardan
- Configuración (modo, dificultad, tamaño, marca del humano) en localStorage con clave propia de Quinto.
- Estadísticas (xWins, oWins, draws, streak, streakPlayer) en localStorage con clave `quinto_stats_v1`.
- Tema y sonido son preferencias compartidas de la Sala (hoy viven en el hub).

## 7. Arte y sonido
Provisorio: formas simples (X y O con Canvas 2D), colores por jugador, indicadores de amenaza/pista/última jugada.
Definitivo: se define después de validar la lógica. Sonidos ya existen en el prototipo (colocar, ganar, empate, amenaza, pista, deshacer) y se pueden portar o simplificar.

## 8. Fuera de alcance de esta versión
- Modo online / multijugador en red.
- Animaciones complejas o partículas más allá del confeti básico.
- IA más profunda que la evaluación actual de las 8 mejores con respuesta del rival.
- Persistencia de partidas en curso (solo config y stats).
- Accesibilidad avanzada más allá de los atajos de teclado listados.

## 9. Tickets
(Lista ordenada tentativa; se detalla después de firmar el GDD)
1. Menú o router mínimo de la Sala (chico).
2. Portar tipos y funciones puras de engine.ts a logic/ con tests (chico).
3. Portar detección de victoria, amenazas (four y open-four) y tablero lleno + tests (chico).
4. Portar pickBestMove y scoring de patrones + tests de casos clave, con seeded RNG inyectable; medir el tiempo de respuesta de la IA difícil en 19×19 y proponer un tope (mediano).
5. Separar render del tablero (Canvas 2D) y estados de juego; el render pasa a Canvas 2D (mediano).
6. Integrar menú, config, deshacer, pista, zoom y fin de partida (mediano).
7. Sonidos y pulido visual básico (chico).

## 10. Criterio de "terminado"
- Se puede jugar una partida completa vs CPU (las 3 dificultades) y vs local.
- Todas las reglas de la sección 3 pasan tests unitarios en logic/.
- El preview muestra tablero en Canvas 2D, turnos, victoria/empate, amenazas, pista y zoom de forma equivalente al prototipo.
- Configuración y estadísticas se guardan y se restauran con claves propias.
- Manu firma el playtest en el preview de Vercel.
