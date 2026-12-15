# Serena Hollywood

Recorrido interactivo del edificio: pisos, unidades, planos y galería.

## Maqueta 3D

- `lib/tres.js` arma la maqueta del edificio (se gira, se separan los pisos, se toca un piso) y la planta de cada piso con los muros levantados. Usa three.js, copiado en `lib/` (no depende de internet).
- `media/muros.js` son los muros de cada plano, detectados por `python tools/generar_muros.py .`. Si cambia un plano de `media/planta/`, hay que volver a correrlo.
- Si el equipo no tiene 3D, queda la vista de respaldo: el render del frente con una franja por piso y el plano 2D.
