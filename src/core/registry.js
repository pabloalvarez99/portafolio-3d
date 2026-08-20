/* ---------------------------------------------------------------------------
   registry.js — the index of the instrument, and all of its copy.

   Twenty-two stations, three bands. Geometry lives in src/stations/<id>.js;
   every word the reader sees lives here, so the whole text can be read, edited
   and audited in one file. Numbers are real: where a figure comes from the
   portfolio itself it is quoted from the chapter, and the chapter is linked.
   --------------------------------------------------------------------------- */

const PF = '/portafolio';

export const BANDS = {
  materia:     { label: 'Materia',     hint: 'lo que ocurre en el silicio' },
  informacion: { label: 'Información', hint: 'lo que los bits significan' },
  sistema:     { label: 'Sistema',     hint: 'lo que el portafolio construyó' },
};

export const STATIONS = [

/* ============================ BANDA I — MATERIA =========================== */
{
  id: '01-lattice', band: 'materia', unit: '5.431 Å',
  title: 'La red cristalina',
  lede: 'Antes que un bit exista hay un cristal. Silicio en red diamante, dopado a propósito con impurezas contadas una por millón.',
  facts: [
    ['Constante de red <em>a</em>', '5.431 Å'],
    ['Átomos por celda', '8 (cúbica diamante)'],
    ['Densidad atómica', '5.00 × 10²² cm⁻³'],
    ['Banda prohibida (300 K)', '1.12 eV'],
    ['Portadores intrínsecos <em>n<sub>i</sub></em>', '1.0 × 10¹⁰ cm⁻³'],
    ['Dopaje de canal', '10¹⁷ – 10¹⁸ cm⁻³'],
    ['Movilidad <em>μ<sub>n</sub></em>', '≈ 1400 cm²/V·s'],
    ['Velocidad térmica', '≈ 10⁷ cm/s'],
    ['Velocidad de deriva', '≈ 10⁴ – 10⁵ cm/s'],
  ],
  mech: `<p>Cada átomo de silicio tiene cuatro electrones de valencia y cuatro vecinos
  tetraédricos. Todos los enlaces están satisfechos: el cristal puro casi no conduce.</p>
  <p>Un átomo de <b>fósforo</b> tiene cinco electrones de valencia. Cuatro se enlazan; el
  quinto queda casi libre — <code>n</code>. Un átomo de <b>boro</b> tiene tres: deja un
  hueco que se comporta como carga positiva móvil — <code>p</code>.</p>
  <p>El movimiento térmico es enorme y desordenado; el campo eléctrico solo lo <i>sesga</i>.
  La deriva es cien veces más lenta que el temblor. Toda la computación del mundo es ese
  sesgo diminuto, ordenado.</p>`,
  links: [],
},
{
  id: '02-mosfet', band: 'materia', unit: '≈ 20 nm',
  title: 'El transistor: aquí nacen 0 y 1',
  lede: 'Una compuerta sobre un óxido de tres capas atómicas. Por debajo del umbral, no conduce: eso es 0. Por encima, invierte el canal: eso es 1.',
  facts: [
    ['Espesor de óxido (EOT)', '0.8 – 1.0 nm'],
    ['Capas atómicas de óxido', '≈ 3 – 4'],
    ['<em>V<sub>DD</sub></em>', '≈ 0.75 V'],
    ['<em>V<sub>th</sub></em>', '≈ 0.3 V'],
    ['Subthreshold swing', '≥ 60 mV/década'],
    ['Razón <em>I<sub>on</sub>/I<sub>off</sub></em>', '10⁵ – 10⁶'],
    ['Tiempo de conmutación', '≈ 1 ps'],
    ['Energía por conmutación', '≈ CV²/2 ≈ 0.03 fJ'],
    ['Paso de compuerta ("3 nm")', '45 – 48 nm reales'],
  ],
  mech: `<p>La compuerta no toca el canal: está aislada por un dieléctrico. Solo empuja
  con su campo. Cuando <code>V_GS &gt; V_th</code>, ese campo atrae suficientes electrones
  a la superficie del silicio tipo p como para <b>invertirla</b>: aparece un canal n entre
  fuente y drenaje, y la corriente pasa.</p>
  <p>El límite de 60 mV/década es de Boltzmann, no de ingeniería: <code>kT/q · ln10</code>
  a 300 K. Por eso el voltaje dejó de bajar y las frecuencias dejaron de subir en 2005.</p>
  <p><b>0 y 1 no existen en la naturaleza.</b> Son dos regiones de voltaje separadas por
  un margen de ruido que alguien eligió. Todo lo demás en este instrumento — cada capítulo
  del portafolio — descansa sobre esa convención.</p>`,
  links: [],
},
{
  id: '03-nand', band: 'materia', unit: '≈ 200 nm',
  title: 'NAND: completitud funcional',
  lede: 'Cuatro transistores. Dos PMOS en paralelo arriba, dos NMOS en serie abajo. Con esta única compuerta se construye cualquier función booleana que exista.',
  facts: [
    ['Transistores', '4 (2 PMOS ‖, 2 NMOS —)'],
    ['Entradas / salidas', '2 / 1'],
    ['Filas de la tabla', '4'],
    ['Retardo FO4', '10 – 20 ps'],
    ['Compuertas en un SoC moderno', '10¹⁰ – 10¹¹ transistores'],
    ['Completitud funcional', 'NAND sola basta'],
    ['Consumo estático ideal', '≈ 0 (CMOS)'],
  ],
  mech: `<p>La red de <b>pull-up</b> (PMOS, en paralelo) y la de <b>pull-down</b> (NMOS,
  en serie) son duales: para cualquier entrada, exactamente una conduce. Nunca hay camino
  de <code>V_DD</code> a tierra — por eso CMOS no consume en reposo, solo al conmutar.</p>
  <p>Serie significa <i>y</i>: los dos NMOS deben abrir para bajar la salida. Paralelo
  significa <i>o</i>: basta un PMOS para subirla. La topología <i>es</i> la tabla de verdad.</p>
  <p>NOT = NAND consigo misma. AND = NAND + NOT. OR = De Morgan. Sumador, multiplexor,
  registro, ALU, CPU. <b>Todo el portafolio es, físicamente, un arreglo de esta pieza.</b></p>`,
  links: [],
},
{
  id: '04-sram', band: 'materia', unit: '≈ 400 nm',
  title: 'La celda que recuerda',
  lede: 'Dos inversores mordiéndose la cola. El estado no se guarda en ninguna parte: se sostiene, activamente, mientras haya voltaje.',
  facts: [
    ['Transistores por celda', '6 (6T)'],
    ['Estados estables', '2'],
    ['Área de celda (nodo avanzado)', '≈ 0.02 µm²'],
    ['Tiempo de acceso L1', '≈ 4 ciclos'],
    ['L1D típica', '48 KB por núcleo'],
    ['Retención', 'volátil — muere sin V<sub>DD</sub>'],
    ['Ventana de metaestabilidad', 'ps, no acotada formalmente'],
  ],
  mech: `<p>La salida del inversor A alimenta la entrada de B; la de B alimenta la de A.
  Si A dice 1, B dice 0, y ese 0 le confirma a A que diga 1. El lazo <b>se demuestra a sí
  mismo</b>. Ese es el bit.</p>
  <p>Escribir es violencia: las <i>bitlines</i> fuerzan el nodo contra la realimentación
  hasta que el lazo se rinde y cae al otro pozo. Leer es delicadeza: se precargan ambas
  líneas y se mide el desbalance sin voltear la celda.</p>
  <p>Entre los dos pozos hay una cresta. Un lazo dejado exactamente ahí no está en 0 ni
  en 1 — está en <b>metaestabilidad</b>, y cuánto tarda en caer es una probabilidad, no
  una garantía. Todo reloj digital existe para no muestrear nunca esa cresta.</p>`,
  links: [],
},
{
  id: '05-byte', band: 'materia', unit: '8 bits · 256 estados',
  title: 'Ocho celdas hacen un byte',
  lede: 'Ocho lazos en fila, leídos juntos. 01001000. Cuarenta y ocho en hexadecimal. La letra H, si alguien acuerda que lo sea.',
  facts: [
    ['Bits', '8'],
    ['Estados representables', '256'],
    ['<code>01001000</code>', '0x48 = 72 = «H»'],
    ['Palabra x86-64', '64 bits = 8 bytes'],
    ['Alineación natural', 'dirección múltiplo del tamaño'],
    ['Orden de bytes', 'little-endian en x86/ARM'],
    ['ASCII', '7 bits, 128 puntos'],
  ],
  mech: `<p>El byte no tiene significado propio. <code>0x48</code> es la letra H en ASCII,
  el número 72 en decimal, la instrucción <code>REX.W</code> en x86-64, y un gris oscuro
  si es un canal de color. <b>El tipo no está en los bits: está en el contrato de quien
  los lee.</b></p>
  <p>Ese es el primer eco del portafolio. Un <code>payload</code> sin esquema es un byte
  sin contrato — y por eso P1 exige <code>source_path</code>, <code>title</code>,
  <code>heading</code> y <code>chunk_index</code> desde la ingesta, antes de que exista
  un consumidor que los pida.</p>`,
  links: [{ t: 'P1 · Cap 1 · Documentos, chunks, points, payloads', href: `${PF}/production-rag/class01.html` }],
},
{
  id: '06-pipeline', band: 'materia', unit: '≈ 0.25 ns por ciclo',
  title: 'El pipeline: un ciclo de reloj',
  lede: 'Buscar, decodificar, ejecutar, acceder, escribir. Cinco etapas en el libro; catorce a veinte en un núcleo real, todas ocupadas a la vez.',
  facts: [
    ['Frecuencia típica', '4.0 – 5.5 GHz'],
    ['Periodo de reloj', '0.18 – 0.25 ns'],
    ['Etapas reales', '14 – 20'],
    ['Ancho de emisión', '6 – 8 µops/ciclo'],
    ['IPC sostenido', '2 – 6'],
    ['Acierto de predicción', '&gt; 99 %'],
    ['Penalización por fallo', '15 – 20 ciclos'],
    ['Ventana fuera de orden', '512 – 630 µops'],
  ],
  mech: `<p>En 0.25 ns la luz recorre 7.5 cm. Un núcleo a 5 GHz no puede esperar a que una
  señal cruce el chip: la única forma de ir rápido es <b>solapar</b>. Mientras una
  instrucción escribe su resultado, cuatro más ya están en vuelo detrás.</p>
  <p>El precio es que el procesador debe <i>adivinar</i>. Ejecuta especulativamente por la
  rama que cree probable y descarta el trabajo si se equivocó. Un fallo de predicción
  cuesta veinte ciclos: la máquina se vació y hay que rellenarla.</p>
  <p>La lección viaja hacia arriba sin cambiar de forma. <b>Un loop sin cota es un pipeline
  sin predictor</b>: funciona hasta que no. P2 lo escribe explícito — tres cotas
  independientes y un argumento de terminación.</p>`,
  links: [{ t: 'P2 · Cap 4 · El loop que debe parar', href: `${PF}/agentic-rag-research/class04.html` }],
},
{
  id: '07-memory', band: 'materia', unit: 'línea de 64 B',
  title: 'La jerarquía: dónde se pierde el tiempo',
  lede: 'L1 en un nanosegundo. La DRAM en cien. Esa razón de 1 a 100 es la que decide, mucho más arriba, si tu búsqueda vectorial responde o no.',
  facts: [
    ['L1D', '≈ 4 ciclos · ~1 ns'],
    ['L2', '≈ 14 ciclos · ~3.5 ns'],
    ['L3', '≈ 45 ciclos · ~12 ns'],
    ['DRAM', '≈ 80 – 100 ns'],
    ['NVMe', '≈ 50 – 100 µs'],
    ['Línea de caché', '64 B'],
    ['Ancho DDR5-6400 (dual)', '≈ 102 GB/s'],
    ['Ancho HBM3e (H200)', '≈ 4.8 TB/s'],
    ['Penalización relativa', 'DRAM ≈ 100 × L1'],
  ],
  mech: `<p>La caché no trae el byte que pediste: trae los <b>64 bytes</b> a su alrededor,
  apostando a que los querrás. Recorrer un arreglo contiguo cuesta un fallo cada dieciséis
  <code>float32</code>. Saltar aleatoriamente por un grafo cuesta un fallo por salto.</p>
  <p>Un vector de 1536 dimensiones en <code>float32</code> pesa 6 KB: <b>96 líneas de
  caché</b>. Comparar la consulta contra un millón de vectores mueve 6 GB de memoria. Ahí
  vive el costo real de la búsqueda densa — no en la aritmética, en el tránsito.</p>
  <p>Por eso HNSW existe, y por eso Qdrant se declara <code>full_scan_threshold: 10000</code>:
  bajo ese tamaño, el escaneo secuencial le gana al grafo. <b>La caché tenía razón.</b></p>`,
  links: [{ t: 'P1 · Cap 4 · Qdrant: lo que cuesta «aproximado»', href: `${PF}/production-rag/class04.html` }],
},
{
  id: '08-die', band: 'materia', unit: '≈ 800 mm²',
  title: 'El die, y el acelerador al lado',
  lede: 'Ochenta mil millones de transistores en un rectángulo de dos centímetros. Ciento treinta y dos SM, quinientos veintiocho tensor cores, todos multiplicando matrices.',
  facts: [
    ['Área del die (H100)', '814 mm²'],
    ['Límite de retícula', '≈ 858 mm²'],
    ['Transistores', '80 × 10⁹'],
    ['Streaming Multiprocessors', '132'],
    ['Tensor cores', '528 (4 por SM)'],
    ['FP16 tensor (denso)', '≈ 990 TFLOPS'],
    ['Un MAC', '2 FLOP'],
    ['Proceso', 'TSMC 4N'],
    ['TDP', '700 W (SXM)'],
  ],
  mech: `<p>Un tensor core no es una ALU rápida: es un <b>arreglo sistólico</b>. Los datos
  entran por un borde, se propagan celda a celda, y cada celda hace una multiplicación y
  una suma acumulada por ciclo sin volver a tocar memoria. La matriz fluye por el silicio.</p>
  <p>La razón de existir es la del cuadro anterior: mover datos cuesta más que calcular.
  Un arreglo sistólico amortiza cada byte leído sobre decenas de operaciones.</p>
  <p>Todo lo que sigue en este instrumento — cada embedding, cada atención, cada respuesta
  generada — <b>es este rectángulo, multiplicando matrices, muy rápido, muchas veces.</b></p>`,
  links: [],
},

/* ========================= BANDA II — INFORMACIÓN ========================= */
{
  id: '09-utf8', band: 'informacion', unit: '1 – 4 bytes por carácter',
  title: 'De bytes a texto',
  lede: 'El primer contrato que alguien impuso sobre los bits. Un byte alto nunca empieza un carácter: 10xxxxxx significa «sigo».',
  facts: [
    ['«H» U+0048', '<code>48</code> — 1 byte'],
    ['«á» U+00E1', '<code>C3 A1</code> — 2 bytes'],
    ['«→» U+2192', '<code>E2 86 92</code> — 3 bytes'],
    ['«🜍» U+1F70D', '<code>F0 9F 9C 8D</code> — 4 bytes'],
    ['Continuación', '<code>10xxxxxx</code>'],
    ['Autosincronizante', 'sí'],
    ['Compatible ASCII', 'sí, byte a byte'],
    ['Puntos de código', '1 114 112'],
  ],
  mech: `<p>UTF-8 es autosincronizante: si caes en medio de un flujo, retrocedes hasta el
  primer byte que no empiece por <code>10</code> y ya estás alineado. Ese detalle es la
  razón de que sobreviviera y las demás codificaciones no.</p>
  <p>Y es la razón de que <b>cortar texto por bytes sea un bug</b>. Un chunker que parte en
  el byte 512 puede partir «á» por la mitad y producir basura. P4 no abre los archivos con
  <code>open(..., encoding="utf-8")</code> sino con <code>tokenize.open</code>, que lee la
  cookie PEP 263 y decodifica como el archivo declara: la diferencia entre «funciona en mi
  corpus» y «funciona en un corpus».</p>`,
  links: [{ t: 'P4 · Cap 3 · La gramática dibuja los límites', href: `${PF}/repomind/class03.html` }],
},
{
  id: '10-bpe', band: 'informacion', unit: '≈ 4 caracteres por token',
  title: 'BPE: el texto se rompe en piezas aprendidas',
  lede: 'Nadie decidió que «token» sea una palabra. Un algoritmo contó pares frecuentes en un corpus y fue fusionando los más comunes hasta llenar el vocabulario.',
  facts: [
    ['Vocabulario <code>cl100k_base</code>', '100 277'],
    ['Vocabulario <code>o200k_base</code>', '≈ 200 000'],
    ['Inglés', '≈ 4 car/token'],
    ['Español', '≈ 3.5 car/token'],
    ['Código', '≈ 3 car/token'],
    ['El espacio', 'pertenece al token siguiente'],
    ['Fusiones', 'aprendidas por frecuencia'],
    ['Reversible', 'sí, sin pérdida'],
  ],
  mech: `<p>Se empieza con bytes sueltos. Se cuenta qué par adyacente aparece más veces, se
  lo fusiona en un símbolo nuevo, y se repite <i>V</i> veces. Las palabras frecuentes quedan
  enteras; las raras se descomponen en piezas. No hay diccionario ni lingüística: <b>hay
  estadística de un corpus congelada en una tabla</b>.</p>
  <p>Consecuencia operativa directa: el presupuesto de contexto se mide en tokens, no en
  caracteres, y la razón cambia por idioma. Un prompt en español cuesta ~15 % más tokens
  que el mismo en inglés. P1 arma sus bloques de contexto numerados bajo un presupuesto de
  tokens exactamente por esto.</p>`,
  links: [{ t: 'P1 · Cap 3 · Generación anclada', href: `${PF}/production-rag/class03.html` }],
},
{
  id: '11-embed', band: 'informacion', unit: 'd = 1536',
  title: 'La tabla de embeddings',
  lede: 'Un entero entra; salen mil quinientos treinta y seis flotantes. La búsqueda es literalmente una fila de una matriz — la parte más simple y la más cara del sistema.',
  facts: [
    ['Matriz <em>E</em>', 'V × d'],
    ['V = 100 277, d = 1536', '154 M parámetros'],
    ['<code>text-embedding-3-small</code>', 'd = 1536'],
    ['<code>text-embedding-3-large</code>', 'd = 3072'],
    ['Un vector en float32', '6.1 KB'],
    ['1 M vectores', '6.1 GB'],
    ['Cuantizado a int8', '1.5 KB'],
    ['Binario (1 bit/dim)', '192 B'],
    ['Embedder falso de P1', 'd = 32, determinista'],
  ],
  mech: `<p>El <i>lookup</i> es un salto de puntero: <code>E[token_id]</code>. Toda la
  semántica está en cómo se entrenaron esas filas, no en la operación.</p>
  <p>La dimensión es <b>capacidad</b>, y capacidad cuesta RAM. Por eso la cuantización no
  es una optimización tardía sino una decisión de arquitectura: int8 divide la memoria por
  cuatro con pérdida de recall medible, y binario por treinta y dos.</p>
  <p>P1 marca el límite del atajo con precisión: su embedder falso tiene <code>dim 32</code>
  y es determinista. <b>Sirve para probar la tubería, no la geometría.</b> Confundir esas
  dos cosas es el error que el capítulo dos existe para prevenir.</p>`,
  links: [{ t: 'P1 · Cap 2 · Dimensión como capacidad', href: `${PF}/production-rag/class02.html` }],
},
{
  id: '12-attention', band: 'informacion', unit: 'O(n²·d)',
  title: 'Atención: QKᵀ, softmax, V',
  lede: 'Cada token pregunta, cada token responde, y el promedio ponderado de las respuestas es el nuevo token. Repetido treinta y dos veces en paralelo, ochenta capas de profundidad.',
  facts: [
    ['Proyecciones', 'Q = XW<sub>Q</sub>, K = XW<sub>K</sub>, V = XW<sub>V</sub>'],
    ['Puntajes', 'QKᵀ / √d<sub>k</sub>'],
    ['Normalización', 'softmax por fila'],
    ['Cabezas típicas', '32'],
    ['d por cabeza', '128'],
    ['Costo', 'O(n²·d)'],
    ['Forward 7B @ 2k tokens', '≈ 2.9 × 10¹³ FLOP'],
    ['Máscara causal', 'triangular superior = −∞'],
  ],
  mech: `<p>La división por <code>√d_k</code> no es cosmética: sin ella los productos punto
  crecen con la dimensión, el softmax se satura, y el gradiente se apaga. Es la misma
  patología que la <b>anisotropía</b> dos cuadros más adelante — escalas que nadie calibró.</p>
  <p>El softmax convierte puntajes en una distribución: <i>todo</i> token recibe algo de
  atención, nunca cero exacto. La atención es blanda por construcción, y esa blandura es la
  raíz de que el modelo pueda mezclar dos hechos parecidos en uno falso.</p>
  <p>El costo es cuadrático en la longitud. Duplicar el contexto cuadruplica el trabajo.
  <b>El presupuesto de contexto es física, no política de producto.</b></p>`,
  links: [],
},
{
  id: '13-geometry', band: 'informacion', unit: 'coseno ∈ [−1, 1]',
  title: 'La geometría del significado — y sus tres trampas',
  lede: 'El espacio codifica de qué se habla. No codifica qué es cierto. Todo fallo de producción de un RAG vive en esa diferencia.',
  facts: [
    ['Similitud', 'cos θ = <em>a·b</em> / ‖a‖‖b‖'],
    ['Pares no relacionados', '0.55 – 0.71'],
    ['Pares relacionados', '0.78 – 0.83'],
    ['Señal útil', 'una banda estrecha arriba'],
    ['Anisotropía', 'un cono, no la esfera'],
    ['Umbral fijo', 'superstición'],
    ['Métrica robusta', 'recall@k, no score'],
    ['Trampa 1', 'pares contradictorios'],
    ['Trampa 2', 'ceguera a la negación'],
    ['Trampa 3', 'cambio de número o entidad'],
  ],
  mech: `<p><b>Trampa 1 — contradicción.</b> «El plazo de reembolso es 30 días» y «…es 45
  días»: mismo tema, misma estructura, hechos opuestos, vecinos cercanos. Nada en el score
  dice cuál está vigente. La vigencia viene del <code>payload</code>, jamás de la geometría.</p>
  <p><b>Trampa 2 — negación.</b> «Los reembolsos <i>no</i> están disponibles» queda pegado a
  «los reembolsos están disponibles». Una edición léxica mínima, una consecuencia semántica
  enorme.</p>
  <p><b>Trampa 3 — números y entidades.</b> «5 días hábiles» vs «15 días hábiles»; «Berlín»
  vs «Múnich». Vectores casi idénticos, hechos materialmente distintos.</p>
  <p>Y la anisotropía explica por qué el umbral copiado de un tutorial es una bomba de
  tiempo: el modelo no usa toda la esfera, ocupa un cono con una dirección media compartida.
  Sube de versión, la distribución baja 0.05, y <code>score_threshold = 0.75</code> devuelve
  vacío en silencio. <b>Alerta sobre la distribución, no sobre el score.</b></p>
  <p class="rule">Retrieval propone, generation dispone.</p>`,
  links: [{ t: 'P1 · Cap 2 · Geometría de embeddings', href: `${PF}/production-rag/class02.html` }],
},
{
  id: '14-hnsw', band: 'informacion', unit: 'm = 16 · ef = 128',
  title: 'HNSW: el grafo por el que se camina',
  lede: 'Capas de menos a más densas. La consulta entra arriba, avanza glotonamente hacia el vecino más cercano, y baja. Visita una fracción de los puntos y acepta perder alguno.',
  facts: [
    ['<code>m</code>', '16 — grado del grafo'],
    ['<code>ef_construct</code>', '128 — calidad de índice'],
    ['<code>hnsw_ef</code>', '128 — amplitud en consulta'],
    ['<code>full_scan_threshold</code>', '10 000'],
    ['Capas', 'probabilidad exponencial'],
    ['Complejidad', '≈ O(log N)'],
    ['Garantía', 'ninguna — es aproximado'],
    ['Corpus del portafolio', '≈ 3 000 docs → escaneo exacto'],
  ],
  mech: `<p>Cada punto se inserta en la capa 0 y, con probabilidad decreciente, también en
  capas superiores. Las capas altas son un mapa carretero de pocos nodos y saltos largos;
  la capa 0 es la calle. La búsqueda desciende: aterriza cerca arriba, refina abajo.</p>
  <p><code>hnsw_ef</code> es el mando de recall contra latencia: más amplitud, mejor recall,
  más tiempo. La forma honesta de calibrarlo es <b>medir recall contra fuerza bruta</b> y
  quedarse con el menor <code>ef</code> que mantiene el recall plano — un número defendible,
  no un default heredado.</p>
  <p>Y <code>full_scan_threshold: 10000</code> es el sistema declarando lo que sabe de sí
  mismo: bajo diez mil puntos, la fuerza bruta gana. Con tres mil documentos, <b>el corpus
  del portafolio corre búsqueda exacta y los parámetros HNSW son ensayo para la escala</b>.</p>`,
  links: [{ t: 'P1 · Cap 4 · Operaciones de Qdrant', href: `${PF}/production-rag/class04.html` }],
},
{
  id: '15-ast', band: 'informacion', unit: '107 líneas, 0 heurísticas',
  title: 'El código no es prosa',
  lede: 'El chunker de prosa inventa un límite porque la prosa no tiene ninguno. El de código no inventa nada: le pregunta al parser de Python dónde están las definiciones y corta ahí.',
  facts: [
    ['<code>chunk_python.py</code>', '107 líneas'],
    ['Heurísticas', '0'],
    ['Apertura', '<code>tokenize.open</code> (PEP 263)'],
    ['Árbol', '<code>ast.parse(source, filename=path)</code>'],
    ['Visitante', '<code>_DefinitionVisitor</code>'],
    ['Identidad', '<code>{path}::{qualname}</code>'],
    ['Identidad en P1', '<code>uuid5(path, idx, sha256)</code>'],
    ['Líneas', '<code>start_line</code> / <code>end_line</code> del AST'],
  ],
  mech: `<p>El visitante mantiene una pila de definiciones padre y compone
  <code>qualname = ".".join((*parents, node.name))</code>. Un método no es <code>handle</code>:
  es <code>Orchestrator.handle</code>. <b>El nombre calificado es el heading path que la
  gramática calcula sola, gratis, sin ambigüedad.</b></p>
  <p>Las dos identidades del portafolio son un contraste deliberado: la de P4 sobrevive a
  ediciones que no tocan la definición; la de P1, direccionada por contenido, cambia con
  cualquier edición. Ninguna es universalmente correcta — cada una encaja su corpus. <b>El
  código tiene nombres que vale la pena conservar; la prosa no.</b></p>
  <p>Y las líneas vienen del AST, no de un conteo posterior: por eso la cita apunta a la
  línea verdadera y se puede verificar abriendo el archivo.</p>`,
  links: [
    { t: 'P4 · Cap 1 · El código no es prosa', href: `${PF}/repomind/class01.html` },
    { t: 'P4 · Cap 4 · La caminata antes del índice', href: `${PF}/repomind/class04.html` },
  ],
},
{
  id: '16-fusion', band: 'informacion', unit: 'k = 60',
  title: 'Dos listas, ninguna escala común',
  lede: 'Un coseno y un peso BM25 no comparten unidades. RRF resuelve el problema tirando los puntajes a la basura y quedándose solo con los rangos.',
  facts: [
    ['Fórmula', 'Σ<sub>b</sub> w<sub>b</sub> / (k + rank<sub>b</sub>(d))'],
    ['<code>k</code>', '60'],
    ['Rango 1 aporta', '1/61 = 0.0164'],
    ['Rango 10 aporta', '1/70 = 0.0143'],
    ['Rango 40 aporta', '1/100 = 0.0100'],
    ['<code>dense_top_k</code>', '40'],
    ['<code>sparse_top_k</code>', '40'],
    ['<code>top_k</code> final', '12'],
    ['<code>score_threshold</code>', '0.0'],
    ['Parámetros aprendidos', 'ninguno'],
  ],
  mech: `<p>El puntaje fusionado de un documento depende <b>solo de sus rangos</b>. La
  constante <code>k = 60</code> amortigua la cabeza de la lista: el primer lugar entusiasta
  de una sola rama no puede dominar. <b>Se premia el consenso por sobre la confianza
  individual.</b></p>
  <p>BM25 la escribió el propio proyecto — tokenizador, <code>fit</code>,
  <code>encode_documents</code>, <code>encode_query</code> — con el IDF plegado dentro de
  los valores del vector disperso y el modificador de Qdrant en <code>none</code>. Así las
  estadísticas del corpus viven en el encoder versionado, no en la base de datos.</p>
  <p>La honestidad del título es sobre lo que RRF <i>no</i> hace: no aprende, no se adapta,
  trata ambas ramas como igualmente fiables en todo rango. Su defensa es que no necesita
  nada, es determinista y casi nunca se equivoca de forma vergonzosa. <b>Una fusión que
  puedes explicar en una pizarra le gana a una que no puedes depurar.</b></p>`,
  links: [{ t: 'P1 · Cap 3 · El sistema que creció', href: `${PF}/production-rag/class03.html` }],
},
{
  id: '17-grounding', band: 'informacion', unit: 'START → … → END',
  title: 'La negativa vive en el grafo, no en el prompt',
  lede: 'Si la evidencia no alcanza, el LLM no se invoca. No porque se lo pidan amablemente en el system prompt, sino porque no existe una arista que llegue hasta él.',
  facts: [
    ['Grafo', 'START → retrieve → rerank → guard'],
    ['Rama válida', '→ generate → cite → finalise'],
    ['Rama vacía', '→ refuse → END'],
    ['Estado', '<code>QueryState</code> (pydantic)'],
    ['Guardia', '<code>refuse_without_evidence</code>'],
    ['Marcadores', '<code>[n]</code> → <code>Citation</code>'],
    ['Campos de la cita', 'source_path · title · heading · chunk_index'],
    ['Marcador inválido', '→ <code>invalid_markers</code>'],
    ['Prompt del sistema', '<code>configs/prompts/system.md</code>'],
  ],
  mech: `<p>El nodo <code>guard</code> aplica la regla estructuralmente: si la recuperación
  volvió vacía o el chequeo de evidencia falla, el grafo enruta a <code>refuse</code> y el
  modelo <b>nunca se llama</b>.</p>
  <p class="rule">Un anclaje que vive en el prompt es una sugerencia.<br>Un anclaje que vive en el grafo es una garantía.</p>
  <p>La cita se resuelve contra los campos que el capítulo uno exigió en la ingesta, mucho
  antes de que existiera un consumidor. Un marcador que apunta a un bloque inexistente no
  se ignora: se elimina y se registra en <code>invalid_markers</code>. <b>Una cita
  alucinada se convierte en una métrica.</b></p>`,
  links: [{ t: 'P1 · Cap 3 · Generación anclada como máquina de estados', href: `${PF}/production-rag/class03.html` }],
},

/* =========================== BANDA III — SISTEMA ========================== */
{
  id: '18-budget', band: 'sistema', unit: '3 cotas · 1 argumento',
  title: 'El loop que debe parar',
  lede: 'Planificar, recuperar, criticar, sintetizar. Y una promesa poco común en el docstring: esto termina — y aquí está por qué.',
  facts: [
    ['Nodos', 'plan → retrieve → critique → synthesize'],
    ['Cota 1', 'presupuesto de pasos'],
    ['Se aplica en', '<code>ResearchState</code>, no en el <code>while</code>'],
    ['Cota 2', 'ninguna sub-pregunta dos veces'],
    ['Se aplica en', '<code>requested</code>, casefolded'],
    ['Cota 3', '<code>max_calls</code> por herramienta'],
    ['Se aplica en', '<code>consume_tool_budget</code>'],
    ['Excepciones', 'StepBudgetExceeded · ToolBudgetExceeded'],
    ['Traza', 'sin reloj — determinista'],
    ['<code>billed_usd</code>', '0.0 en la ruta libre'],
  ],
  mech: `<p>La condición del <code>while</code> es un <b>horario</b>. La excepción dentro del
  estado es la <b>ley</b>. Si la única defensa fuera la condición del loop, un refactor
  futuro — un segundo call site, una rama que recupera sin chequear — rompería la
  terminación en silencio. Con la ley en el estado, <i>cualquier</i> camino que registre el
  paso once bajo un presupuesto de diez levanta excepción, crea lo que crea el loop que lo
  rodea.</p>
  <p>Las tres cotas matan tres loops infinitos distintos: el que nunca para porque nada
  externo lo detiene; el <i>Día de la Marmota</i> del crítico que vuelve a proponer la
  sub-pregunta ya intentada; y el que agota una sola herramienta mientras quedan pasos
  globales.</p>
  <p>La traza se niega a cargar un reloj. Sin timestamps, dos corridas de la misma tarea
  producen <b>trazas byte-idénticas</b> — y un test puede aseverar sobre la traza misma.</p>`,
  links: [
    { t: 'P2 · Cap 4 · El loop que debe parar', href: `${PF}/agentic-rag-research/class04.html` },
    { t: 'P2 · Cap 3 · El estado es la máquina', href: `${PF}/agentic-rag-research/class03.html` },
  ],
},
{
  id: '19-fleet', band: 'sistema', unit: 'sequence = len(trace)',
  title: 'Handoffs: coordinación sin disfraz',
  lede: 'Los agentes no son prompts con personalidad: son un protocolo. Un handler por especialista, verificado al registrar. Un despacho que falla ruidosamente.',
  facts: [
    ['Especialistas', 'researcher · analyst · writer'],
    ['Contrato', 'un handler por especialista'],
    ['Verificación', 'al registrar, no al usar'],
    ['Despacho desconocido', 'falla ruidosamente'],
    ['Handoffs', 'síncronos'],
    ['Cota', '<code>limits.max_handoffs</code>'],
    ['Parada', '<code>{action:"stop", reason:"max_handoffs"}</code>'],
    ['Fallo de especialista', 'status <code>degraded</code>'],
    ['Ordinal del evento', '<code>sequence = len(trace)</code>'],
    ['Último evento', 'siempre <code>stop</code>'],
    ['Grafo de rutas', '<code>frozenset</code>'],
  ],
  mech: `<p>El presupuesto de handoffs es el presupuesto de pasos de P2 <b>un nivel más
  arriba</b>: lo que se acota ya no son llamadas a herramientas sino la coordinación misma.
  Cuando se agota, la corrida no devuelve un 200 vacío — devuelve un final con nombre.</p>
  <p>Cuando un especialista revienta, el orquestador ni muere ni disimula: la corrida
  <b>degrada</b> y el resultado registra qué agente estaba activo — «la tarea degradó
  mientras research estaba activo». Un crash se contiene en el límite que el protocolo ya
  había dibujado.</p>
  <p>El libro mayor no puede saltarse un número: <code>sequence = len(trace)</code>. Ningún
  evento se inserta sin renumerar, ninguno se pierde sin dejar hueco, y dos corridas de la
  misma tarea en ruta libre producen secuencias idénticas. El último evento es
  <code>stop</code> en <b>los cuatro caminos de salida</b> — éxito, presupuesto, límite de
  reintentos, error. Pase lo que pase, el libro cierra.</p>`,
  links: [
    { t: 'P3 · Cap 1 · La forma de la flota', href: `${PF}/multi-agent-orchestration/class01.html` },
    { t: 'P3 · Cap 4 · El loop y el libro mayor', href: `${PF}/multi-agent-orchestration/class04.html` },
  ],
},
{
  id: '20-edge', band: 'sistema', unit: '404 · 503 · 502',
  title: 'El borde tipado',
  lede: 'Tres fallos que casi todo gateway confunde en uno: ruta desconocida, ruta sin configurar, ruta muerta. Aquí tienen tres códigos y tres nombres distintos.',
  facts: [
    ['<code>upstream_url()</code>', '→ <code>str | None</code>'],
    ['<code>None</code>', '404 · <code>route_not_found</code>'],
    ['<code>""</code>', '503 · <code>upstream_unconfigured</code>'],
    ['URL + httpx falla', '502 · <code>upstream_down</code>'],
    ['<code>RateLimitDecision</code>', '<code>allowed</code> + <code>retry_after</code>'],
    ['Adaptador', '<code>enforce_rate_limit</code> → 429'],
    ['Cabecera', '<code>Retry-After</code>'],
    ['Estado de servicio', 'up / down / unconfigured'],
    ['Redacción', '<code>[REDACTED]</code> ≠ <code>[OMITTED]</code>'],
    ['El reloj', 'es un argumento'],
  ],
  mech: `<p>El limitador no sabe qué es HTTP. Su único verbo, <code>consume(identity)</code>,
  devuelve un dataclass congelado de dos campos. Esa es toda su opinión sobre una petición,
  expresable sin importar una sola línea del framework web. En el borde, un adaptador fino
  la traduce al protocolo.</p>
  <p>El dividendo es concreto: los tests construyen el limitador, le pasan un <b>reloj
  falso</b> y aseveran sobre valores. Sin cliente HTTP, sin fixture de app. Por eso este
  proyecto puede probar su rate limiter de forma exhaustiva mientras la mayoría prueba el
  suyo de casualidad.</p>
  <p>Y la distinción de estados es operabilidad pura. Un cliente con 404 debe arreglar su
  URL. Uno con 503-unconfigured debe hablar con quien despliega. Uno con 502 debe esperar.
  <b>Tres acciones distintas para tres fallos distintos.</b></p>`,
  links: [
    { t: 'P5 · Cap 3 · Rate limiting como objeto de decisión', href: `${PF}/ai-platform/class03.html` },
    { t: 'P5 · Cap 4 · El borde tipado', href: `${PF}/ai-platform/class04.html` },
  ],
},
{
  id: '21-wire', band: 'sistema', unit: '≈ 200 000 km/s',
  title: 'El cable: de vuelta a la física',
  lede: 'La respuesta sale del proceso, se serializa, se cifra, se parte en paquetes y viaja como luz por vidrio. Dos tercios de c, y ni un metro más rápido.',
  facts: [
    ['Velocidad en fibra', '≈ 200 000 km/s (⅔ c)'],
    ['Santiago → Virginia', '≈ 8 200 km'],
    ['Piso teórico ida y vuelta', '≈ 82 ms'],
    ['RTT real medido', '≈ 120 – 180 ms'],
    ['MTU Ethernet', '1500 B'],
    ['Handshake TLS 1.3', '1 RTT (0-RTT en reanudación)'],
    ['HTTP/3', 'QUIC sobre UDP'],
    ['PoPs de la red de borde', 'cientos de ciudades'],
  ],
  mech: `<p>El límite de latencia entre continentes no es de ingeniería, es de
  <b>electrodinámica</b>. Ninguna optimización de servidor recorta los 82 ms que la luz
  tarda en ir y volver. Por eso el borde existe: no para calcular más rápido, sino para
  <b>estar más cerca</b>.</p>
  <p>Cada byte de esa respuesta empezó como el sesgo de una nube de electrones a través de
  un canal invertido de veinte nanómetros, veinte cuadros más atrás. Se volvió voltaje,
  luego lógica, luego un lazo estable, luego un byte, luego un token, luego un vector, luego
  una cita verificable — y ahora vuelve a ser física: fotones en un vidrio, bajo el mar.</p>`,
  links: [{ t: 'P5 · Cap 5 · La ruta libre sale a producción', href: `${PF}/ai-platform/class05.html` }],
},
{
  id: '22-atlas', band: 'sistema', unit: '5 repos · 26 capítulos',
  title: 'El atlas',
  lede: 'Cinco sistemas, una disciplina: decir lo que es verdad, en código. Cada nodo abre el capítulo real.',
  facts: [
    ['P1 production-rag', '4 capítulos · flagship'],
    ['P2 agentic-rag-research', '4 capítulos'],
    ['P3 multi-agent-orchestration', '5 capítulos'],
    ['P4 repomind', '4 capítulos'],
    ['P5 ai-platform', '5 capítulos'],
    ['Tríptico transversal', '3 capítulos'],
    ['Total', '26 capítulos'],
    ['ADN compartido', '7 hebras'],
  ],
  mech: `<p><b>La regla de la ruta libre:</b> cada proyecto corre de punta a punta en un
  laptop sin API keys, sin red y sin cuentas. No como respaldo — <i>por defecto</i>. La ruta
  hospedada existe en los cinco, pero es una costura a la que uno opta, nunca un peaje para
  ver funcionar el sistema.</p>
  <p>P1 embedder falso <code>dim 32</code> · P2 corpus falso, no contacta nada ·
  P3 equipo falso con <code>billed_usd: 0.0</code> en la traza · P4 repositorio de fixtures
  mínimo · P5 gateway que arranca con cero upstreams configurados.</p>
  <p>Las siete hebras que atraviesan los cinco: protocolos · fake-first · evals ·
  costuras de observabilidad · ADRs · CI con llaves vacías · READMEs honestos.</p>`,
  links: [
    { t: 'Abrir el libro completo', href: `${PF}/index.html` },
    { t: '⁂ I · La ruta libre', href: `${PF}/cross/class01.html` },
    { t: '⁂ II · El vocabulario de errores', href: `${PF}/cross/class02.html` },
    { t: '⁂ III · Los oráculos de test', href: `${PF}/cross/class03.html` },
  ],
},
];

/* Lazy module loaders — Vite resolves this glob at build time. */
const MODULES = import.meta.glob('../stations/*.js');

export function loaderFor(id) {
  const key = `../stations/${id}.js`;
  const mod = MODULES[key];
  if (!mod) throw new Error(`station module not found: ${key}`);
  return mod;
}

export const byId = (id) => STATIONS.findIndex(s => s.id === id);
