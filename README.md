# El Portafolio, desde el silicio

Un instrumento en 22 escalas. Recorre la misma cadena causal desde la red cristalina
del silicio hasta una flota de agentes en producción, y en cada escala muestra —en
three.js, animado y con números reales— qué está ocurriendo físicamente.

**En vivo:** fuera de línea desde noviembre de 2026 (el proyecto de Vercel `portafolio-3d-gamma.vercel.app` está en pausa). Se puede correr en local con los pasos de abajo.

La pregunta que responde es una sola: *cómo se convierte 0 y 1 en todo lo demás.*
No por analogía. Estación por estación, con la magnitud de cada paso a la vista.

---

## Las tres bandas

### I — Materia · lo que ocurre en el silicio

| # | Escala | Estación |
|---|--------|----------|
| 01 | 5.431 Å | La red cristalina |
| 02 | ≈ 20 nm | El transistor: aquí nacen 0 y 1 |
| 03 | ≈ 200 nm | NAND: completitud funcional |
| 04 | ≈ 400 nm | La celda que recuerda |
| 05 | 8 bits · 256 estados | Ocho celdas hacen un byte |
| 06 | ≈ 0.25 ns por ciclo | El pipeline: un ciclo de reloj |
| 07 | línea de 64 B | La jerarquía: dónde se pierde el tiempo |
| 08 | ≈ 800 mm² | El die, y el acelerador al lado |

### II — Información · lo que los bits significan

| # | Escala | Estación |
|---|--------|----------|
| 09 | 1 – 4 bytes por carácter | De bytes a texto |
| 10 | ≈ 4 caracteres por token | BPE: el texto se rompe en piezas aprendidas |
| 11 | d = 1536 | La tabla de embeddings |
| 12 | O(n²·d) | Atención: QKᵀ, softmax, V |
| 13 | coseno ∈ [−1, 1] | La geometría del significado — y sus tres trampas |
| 14 | m = 16 · ef = 128 | HNSW: el grafo por el que se camina |
| 15 | 107 líneas, 0 heurísticas | El código no es prosa |
| 16 | k = 60 | Dos listas, ninguna escala común |
| 17 | START → … → END | La negativa vive en el grafo, no en el prompt |

### III — Sistema · lo que el portafolio construyó

| # | Escala | Estación |
|---|--------|----------|
| 18 | 3 cotas · 1 argumento | El loop que debe parar |
| 19 | sequence = len(trace) | Handoffs: coordinación sin disfraz |
| 20 | 404 · 503 · 502 | El borde tipado |
| 21 | ≈ 200 000 km/s | El cable: de vuelta a la física |
| 22 | 5 repos · 26 capítulos | El atlas |

La última estación es el índice: desde ahí se entra a los capítulos del portafolio
escrito, servidos desde este mismo deploy en `/portafolio`.

---

## Cómo está hecho

- **three.js** r0.185 en ESM, sin framework y sin TypeScript.
- **Un solo renderer, una sola cámara, un solo bucle** (`src/core/stage.js`). Cada
  estación es un módulo que devuelve `{ group, view, update(t, dt) }` y nada más.
- **Code splitting por estación** vía `import.meta.glob`: un chunk por estación, que
  se carga cuando entras a ella.
- **Encuadre por 8 esquinas**: la cámara se sitúa proyectando las ocho esquinas del
  bounding box de la escena sobre los planos del frustum, con el término de
  profundidad descontado. `camera.setViewOffset()` desplaza la proyección para que la
  ficha lateral no tape nada.
- **Todo es determinista.** No hay `Math.random` en la construcción: un PRNG con
  semilla genera cada red, cada grafo y cada nube de puntos, así que la escena de hoy
  es idéntica a la de mañana.
- **Presupuesto de rendimiento**: si el equipo no aguanta, el bucle baja el bloom y
  el device pixel ratio en vez de arrastrarse.

Toda la copia —cada palabra que se lee en pantalla— vive en un único archivo,
`src/core/registry.js`, para que el texto completo se pueda leer y auditar de una vez.

---

## Correr en local

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/
npm run preview
```

`prebuild` y `predev` copian los capítulos del portafolio escrito a
`public/portafolio`. Si la fuente no está, el script lo dice y sigue: la copia
versionada en el repo es suficiente para construir.

---

## El portafolio escrito

Este instrumento es la contraparte visual de **The Portfolio Series**: cinco repos y
un tríptico transversal, 26 capítulos.

| Repo | Tema |
|------|------|
| `production-rag` | RAG en producción, de punta a punta |
| `agentic-rag-research` | El loop agéntico y sus cotas |
| `multi-agent-orchestration` | Handoffs y coordinación explícita |
| `repomind` | Entender código sin heurísticas |
| `ai-platform` | La plataforma: borde tipado, límites, trazas |

---

[@pabloalvarez99](https://github.com/pabloalvarez99)
