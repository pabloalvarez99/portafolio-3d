# Lesson L3 — Embedding Geometry

**Anchor:** portfolio project `production-rag`, milestone M1 (dense retrieval over the `dense` named vector, Cosine)
**Course level:** principal-level AI Engineering — production portfolio track (project 1 of 5)
**Prerequisites:** L2 (class01.md) — especially sections 3.3 (hashing/IDs), 3.4 (first look at embeddings), and 3.8 (payload contract)
**Reading time:** 40–55 minutes, plus answers to section 7
**Deliverable from you:** written answers to the 8 questions in section 7

> Lesson L3 — Embedding Geometry (anchor: portfolio project production-rag, milestone M1)

---

## How to use this handout

L2 treated the embedding model as a black box with a contract: text in, vector out, deterministic fake for tests. L3 opens the box — not the neural architecture (irrelevant at this layer), but the *geometry* the box produces and the engineering consequences of that geometry. Do the arithmetic in sections 3.2 and 5 by hand once; everything else in the lesson is commentary on those numbers. Answer section 7 in writing, from memory, before opening the solution file when it arrives.

### Ground truth box (what exists in M1, restated for this lesson)

| Fact | Value |
|---|---|
| Live embedding paths | `fake` (dim 32, deterministic, offline) · OpenAI (dim 1536, paid) — behind one interface in `retrieval/embeddings.py` |
| Distance metric | Cosine, declared on the collection in `retrieval/store.py` |
| What gets embedded | Chunk text (heading-aware, per L2 chunking) |
| Geometry provenance | Payload field `embedded_model` on every point |
| Geometry probe (seed) | `data/eval/golden.jsonl` — ~12 questions with `expected_source_paths` |
| **Roadmap, not live** | sparse/hybrid/RRF (M2), reranker, generation, `POST /v1/query`, Ragas in CI |

---

## 0. Context fit — why geometry is the next lesson

L2 gave you a pipeline that reliably turns documents into points. It said almost nothing about whether the *vectors on those points are any good* — because with the fake embedder, they are deliberately not. Dim 32, deterministic, semantically meaningless: the fake proves plumbing. The moment you point the CLI at the OpenAI path, retrieval quality stops being a plumbing question and becomes a geometry question: **does the embedding space place the right chunks near the right queries?**

That question caps everything downstream. Ranking, thresholds, hybrid fusion (M2), reranking, and generation all consume the output of one operation: nearest-neighbor search in this space. If the geometry is good, later stages mostly arrange its gifts; if it is bad, later stages are an expensive theater performed on top of noise. Recall@k — the first metric your golden set will compute — is, literally, a statement about geometry: *is at least one expected chunk among the k nearest neighbors of the query?*

There is a second reason this lesson comes before Qdrant operations (L4). Engineers who learn the database first tend to treat retrieval problems as database problems: tune `hnsw` parameters, add payload indexes, fiddle with `score_threshold`. Most retrieval problems in text RAG are not database problems. They are geometry problems — chunk content, model choice, query phrasing — and no index parameter fixes a chunk that was embedded into the wrong neighborhood. Learn to see the space first; learn to operate the store second.

> **Live vs roadmap discipline.** Everything here is taught against M1 as it exists: dense vectors, Cosine, two embedder implementations, a golden set seed. Hybrid scoring, learned rerankers, and query-time rewriting are M2+; where they illuminate a geometric point they are named as roadmap, nothing more.

---

## 1. Learning objectives

By the end of this lesson you should be able to:

1. **Compute** cosine similarity by hand on small vectors and **interpret** what normalization does and does not remove from the signal.
2. **Explain** why embedding spaces encode topic rather than truth, using contradiction pairs, negation, and numeric facts as evidence.
3. **Reason** about anisotropy: why raw similarity scores live in a narrow, high band, and why a universal score threshold is superstition.
4. **Defend** the precise boundary between what the fake embedder validates (plumbing) and what it can never validate (semantics) — and state what *does* validate semantics.
5. **Design** a nearest-neighbor audit and a golden-set probe that tell you whether your embedding space is healthy *before* you trust any downstream metric.
6. **Predict** the geometric consequences of L2 decisions: chunk size, heading context, model migration, and mixed-model collections.

---

## 2. Concept — one definition, one contrast

**Embedding geometry** is the learned metric structure of the vector space an embedding model produces: which texts are neighbors, which are far, how scores are distributed, and what "near" actually means for your corpus — treated as an *inspectable, testable property of your system*, not as magic inside an API.

The contrast, as in L2, is with the notebook stance: *"the model returns 1536 floats; similar texts have similar floats; don't worry about it."* That stance survives until the first production incident: a query that retrieves a contradictory policy (near-neighbor, wrong answer), a threshold that silently filters out everything after a model upgrade (score distributions shifted), a re-ingest that halves recall because chunk text changed shape (geometry moved). None of these are visible in the floats themselves. All of them are visible if you know how to look at the *space*.

The engineer's stance: the embedding model is a component with a behavioral contract — stated in geometry, verified with probes — exactly as load-bearing as the idempotency contract from L2, and exactly as testable.

---

## 3. Theory (deep)

### 3.1 What an embedding model actually learns

You do not need transformer internals for this lesson. You need the training *objective*, because the objective is the geometry.

Text embedding models are trained with a contrastive objective: shown pairs of texts that belong together (question/answer, query/document, paraphrase/paraphrase), pull their vectors together; shown pairs that don't, push them apart. After enough pairs, "belonging together" generalizes into a smooth space where *topically and functionally related* texts cluster.

Two consequences follow immediately:

1. **The space encodes the training distribution's notion of "related."** A model trained heavily on question/answer pairs learns that questions and their answers belong near each other — which is why a *question* can retrieve a *declarative chunk* at all, despite looking nothing alike as strings. Your retrieval works because of the training pairs, not because of any property of your corpus.
2. **Nothing in the objective rewards truth.** "30 days" and "45 days" belong together — they are the same *kind* of statement about the same topic. Contradiction is a topic-level relationship. The geometry is doing exactly what it was trained to do when it places them side by side.

> **Industry note.** When a staff engineer hears "the embeddings are bad," the first question is "bad relative to which objective?" A general-purpose model may genuinely place legal boilerplate near legal boilerplate while being blind to the *one clause* that matters to your queries. The fix is rarely a different database; it is chunking (L2), model selection, or domain fine-tuning — all geometry decisions.

### 3.2 Cosine similarity, done properly

Definition, repeated from L2 because this time we do the arithmetic:

```
cosine(u, v) = (u · v) / (‖u‖ · ‖v‖)
```

Worked numbers — compute along, don't skim:

```
u = [1, 2, 0, 1]      v = [2, 4, 0, 2]      w = [0, 1, 3, 0]

u · v = 1·2 + 2·4 + 0·0 + 1·2 = 12
‖u‖ = √(1+4+0+1) = √6 ≈ 2.449      ‖v‖ = √(4+16+0+4) = √24 ≈ 4.899
cosine(u, v) = 12 / (2.449 × 4.899) ≈ 12 / 12.0 = 1.0

u · w = 0 + 2 + 0 + 0 = 2
‖w‖ = √(0+1+9+0) = √10 ≈ 3.162
cosine(u, w) = 2 / (2.449 × 3.162) ≈ 0.258
```

Observations worth more than the arithmetic:

- **`v` is exactly `2u`** — double the length, same direction — and the score is 1.0. Cosine erases magnitude entirely. In text terms: a chunk that says something once and a chunk that says it at twice the length score as identical in direction. This is why Cosine is the right default when chunk length varies but shouldn't dominate relevance.
- **Normalization is the same operation done once.** Precompute `û = u/‖u‖` and cosine becomes a plain dot product: `cosine(u,v) = û · v̂`. This is why Qdrant's Cosine distance and normalized-dot are computationally interchangeable — the metric choice costs nothing extra at query time.
- **What cosine throws away is sometimes signal.** If chunk length correlates with information density in your corpus, cosine deliberately ignores that. For M1's short, uniform-ish markdown chunks, that is the right trade. The day you embed *documents* of wildly varying length, revisit it — Dot distance preserves magnitude; Euclid penalizes it.

### 3.3 Similarity ≠ truth — the three canonical traps

This is the most important subsection in L3. The geometry encodes *aboutness*; production failures happen when the system behaves as if it encoded *correctness*. Three traps, all reachable with M1's exact stack:

**Trap 1 — Contradiction pairs.** "The refund window is 30 days" / "The refund window is 45 days": same topic, same structure, opposite facts → near-neighbors. You saw the storage half of this failure in L2 (the stale orphan). The geometric half is worse: *even with perfect hygiene, both versions are equally retrievable.* Nothing in the score tells you which is current. Currency must come from payload metadata (`ingest_run_id`, GC discipline) and, later, generation-side reasoning — never from the geometry.

**Trap 2 — Negation blindness.** "Refunds are not available for digital goods" embeds very near "Refunds are available for digital goods." Negation is a small lexical edit with a huge semantic consequence, and contrastive training underweights single-token differences. Dense retrieval is notoriously soft on negation; if your domain is policy-, compliance-, or medical-flavored, this is not an edge case, it is Tuesday.

**Trap 3 — Number and entity swaps.** "5 business days" vs "15 business days"; "Berlin" vs "Munich" in an otherwise identical sentence. Small edits, near-identical vectors, materially different facts.

The design conclusion: **retrieval proposes, generation disposes.** The dense stage's job is recall — get the *topic* into the candidate set. Adjudicating which candidate is true, current, and non-contradicted is the job of stages that read the actual text (reranker, LLM with citations — M3+). A system that asks its embeddings to arbitrate truth is asking geometry to do semantics' job, and it will fail politely, with plausible-looking scores.

### 3.4 Anisotropy — why your scores all look the same

Run nearest-neighbor search over a real embedding space and you will notice something disturbing: the scores cluster. Random unrelated pairs don't score 0.0; they score 0.55, 0.62, 0.71. Genuinely related pairs score 0.78, 0.83. The whole usable signal lives in a narrow band near the top.

This is **anisotropy**: the model does not use the whole sphere. Embeddings occupy a narrow cone — a shared "average direction" carrying frequent, generic features (language, common tokens, boilerplate structure) — and the discriminative signal is the *residual* after that shared direction. Consequences that matter operationally:

- **A fixed score threshold is superstition.** "Keep results above 0.7" assumes a calibrated, uniform score scale. Real scales are model-, corpus-, and even query-dependent: 0.7 on one model means "decent match"; on another, "barely above the noise floor." Thresholds must be set from *your* score distribution (section 3.9), and re-derived after any model change.
- **Rank is more robust than score.** "Is the expected chunk in the top 5?" survives anisotropy; "did it score above X?" often does not. This is why recall@k is the workhorse metric and raw-score cutoffs are a smell — L4 will operationalize both.
- **Small score gaps can be meaningful.** In a compressed band, 0.79 vs 0.83 may separate a right answer from a wrong one. Do not round scores in logs; do not truncate them in evals.

> **Industry note.** The classic junior bug: ship a `score_threshold = 0.75` copied from a tutorial, then a model upgrade shifts the whole distribution down by 0.05 and retrieval silently returns nothing. No exception, no alert — just empty context windows and a generator that starts saying "I don't have information about that" for everything. If you take one monitoring idea from L3: *alert on the score distribution, not on individual scores.*

### 3.5 Dimension as capacity — and the exact boundary of the fake embedder

Dimension is the space's expressive budget. 1536 dimensions give the model room to separate fine-grained distinctions; 32 do not. But "more is better" is not the lesson — the lesson is **what each dimensionality in M1 is *for***:

- **OpenAI path, dim 1536:** carries semantics. This is the space where golden questions must find their expected chunks.
- **Fake path, dim 32:** carries *nothing but determinism*. Its vectors are constructed from the text (typically via hashing), so identical texts get identical vectors and different texts get *effectively random relative directions*.

From that second bullet, derive the boundary precisely:

| Claim | Fake can test it? | Why |
|---|---|---|
| Pipeline wires load→chunk→embed→upsert correctly | ✓ | Plumbing is semantics-agnostic |
| Idempotency: same input, same IDs, same vectors | ✓ | Determinism is exactly what the fake provides |
| Cosine math, store config, payload round-trip | ✓ | Algebra doesn't care about meaning |
| "The refund question retrieves the refund chunk" | ✗ | That is a *semantic* claim; the fake's geometry is noise |
| Recall@k on the golden set | ✗ | A metric over semantic neighborhoods |
| Chunk-size A/B (L2, Q5) | ✗ | The whole experiment is about embedding content |

The fake is a **plumbing fixture**. The day someone reports "retrieval looks random in the demo," the first question is which embedder the demo ran — because with the fake, random-looking retrieval is *correct behavior*, and with OpenAI it is a geometry incident.

### 3.6 Query–document asymmetry

Your queries will be short questions ("how long is the refund window?"); your points are declarative paragraphs. As strings they share almost no vocabulary with their answers ("30 days" appears in the answer, not the question). Yet same-space retrieval works — because of the training objective from 3.1: the model was explicitly taught that questions live near their answers.

Hold onto two nuances:

1. **"Works" is distributional, not guaranteed.** The asymmetry is bridged on average, across the training distribution. Any individual query phrasing can land badly — which is why evals measure *recall over a set*, never one lucky query.
2. **You can help the geometry.** Chunk text that includes its heading (L2) gives the space the topic words a question is likely to contain. Query-side tricks (rewriting, hypothetical-answer embedding) exist — they are roadmap (M2+), but their entire mechanism is *reducing this asymmetry*. When you meet them, you will recognize them as geometry, not magic.

### 3.7 The geometry of L2's decisions

L2's pipeline choices were presented as hygiene. They are also geometry, and now you can see why:

- **Chunk size** — an oversized chunk's vector is the centroid of several topics: near many things, closest to nothing ("similar to everything, match for nothing"). An undersized chunk's vector is a point of noise with no topic mass. Chunk size *is* a geometric resolution knob.
- **Heading context** — prepending or conditioning on the heading moves every chunk in a section toward its topic words. Two sections about overlapping topics ("Refunds" vs "Exchanges") separate *more* cleanly when headings ride along. Payload `heading` is for citations; heading-in-embedding-input is for geometry. Know which one your pipeline does and why.
- **What you embed ≠ what you store.** The embedding input and the payload `text` are allowed to differ (embed "heading + body", store "body" for clean citations). This is a legitimate, powerful design — but it must be a *decision*, documented, because it surprises everyone who later diffs embeddings against payloads.
- **Corpus language and format** — a model trained mostly on English prose embeds Spanish docs, code blocks, and tables with varying fidelity. Your 9-doc sample corpus is English markdown; the moment real docs include code snippets or mixed languages, you are in a different part of the space, with different neighborhoods, and your thresholds and baselines move.

### 3.8 Model identity, migration, and the `embedded_model` field

Every embedding model produces **its own incompatible space.** A vector from OpenAI's model and a vector from any other model — or from a *different version* of the same model — are points in different universes. Cosine between them is a random number with extra steps.

Hard rules that follow:

1. **One collection, one model.** All points in `production_rag` must share one embedding model and version. Mixing models in one collection corrupts every query — the query vector (from today's model) is measured against points in yesterday's universe.
2. **Model change = full re-embed.** There is no incremental path: new model, new geometry, every chunk re-embedded, collection recreated or versioned. (This is another place L2's `--recreate-collection` is the honest tool.)
3. **Provenance must be stored.** That is what `embedded_model` in M1's payload is *for*: at 2 a.m., "which model embedded this point?" must be a query, not an archaeology dig. When you migrate, this field is also your audit trail that the old universe is gone.

### 3.9 Inspecting a space — the two probes you run before trusting anything

Geometry is inspectable. Two cheap probes, both runnable against M1 with the OpenAI path:

**Probe 1 — Nearest-neighbor audit.** Pick 5–10 chunks at random; for each, retrieve its top-5 neighbors *excluding itself* and read them. Healthy space: neighbors are topically adjacent (same doc family, same concepts). Sick space: neighbors look random, or *everything* clusters around one boilerplate chunk (anisotropy symptom), or duplicates/near-duplicates dominate (L2 hygiene problem surfacing geometrically). Fifteen minutes, no tooling beyond a query script, and it catches most space-level pathologies.

**Probe 2 — Golden-set geometry probe.** `golden.jsonl` is not just an eval seed; it is a set of *labeled point-to-region queries*. Embed each question (same model as the corpus — 3.8), retrieve top-k, and check whether `expected_source_paths` appear. At M1 scale this is recall@k done by hand. Its geometric reading: each golden question asserts "this region of the space is reachable by this kind of query." A question that consistently fails is either a bad expectation, a chunking problem (the answer isn't a retrievable unit — L2), or a space that doesn't separate this topic — and the two probes together usually tell you which.

Record what you see (scores, ranks, neighbors) in a cli-log, per your vault discipline. Geometry intuition is built from looking at real neighborhoods, not from reading about them.

---

## 4. In this repo (theory → paths)

| Concept | Location | Note |
|---|---|---|
| Embedding interface + impls | `src/production_rag/retrieval/embeddings.py` | One seam, two universes: fake-32 (plumbing) and OpenAI-1536 (semantics) |
| Distance metric declaration | `src/production_rag/retrieval/store.py` | `ensure_collection(..., distance=Cosine)` on the `dense` named vector |
| What gets embedded | `src/production_rag/ingest/` (chunking → pipeline) | Chunk text as produced by the L2 chunker; check whether heading rides into the embedding input |
| Geometry provenance | payload `embedded_model` | Written at ingest; your audit trail for model identity (3.8) |
| Score/rank consumers | (M2+: retrieval API) | Not live — but *decide now* that recall@k, not raw thresholds, will be your primary metric |
| Geometry probe seed | `data/eval/golden.jsonl` | `expected_source_paths` = labeled query→region assertions |
| Dimension/cost coupling | payload `token_count_est`; `configs/default.yaml` | Embedding cost scales with tokens; chunk size moves both geometry (3.7) and price |

Two discipline points carry over from L2 with geometric teeth:

- **`source_path` stability (again).** The golden probe compares payload paths to expected paths *as strings*. Geometry can be perfect and the probe still scores zero on drifted paths. Geometry bugs and contract bugs produce identical symptoms — zero recall — which is why L2's path discipline is a prerequisite for trusting any L3 measurement.
- **Which embedder produced the collection is environmental, not visible in the floats.** A 32-dim collection and a 1536-dim collection differ in schema (Qdrant enforces dimension), so the store won't let you mix them silently — but *two different 1536-dim models* would pass the schema check while being geometrically incompatible. Schema validates shape, never semantics. That gap is exactly what `embedded_model` and 3.8's rules exist to close.

---

## 5. Worked example — a tiny space, computed honestly

Take three chunks (fake-doc universe, dim 4 for hand arithmetic — the conclusions scale, the numbers are illustrative):

```
A = "Refund window is 30 days"                    a = [1.0, 0.9, 0.0, 0.1]
B = "Refund window is 45 days"                    b = [1.0, 0.9, 0.1, 0.0]
C = "Shipping carriers and tracking"              c = [0.0, 0.1, 1.0, 0.9]
Q = query: "how long is the refund window?"       q = [0.9, 1.0, 0.0, 0.0]
```

Normalize (‖a‖ ≈ 1.349, ‖b‖ ≈ 1.349, ‖c‖ ≈ 1.356, ‖q‖ ≈ 1.345) and compute cosines against the query:

```
cos(q, a) = (0.9 + 0.9) / (1.345 × 1.349) ≈ 1.80 / 1.815 ≈ 0.992
cos(q, b) = (0.9 + 0.9 + 0) / (same)      ≈ 0.992
cos(q, c) = (0 + 0.1 + 0 + 0) / (1.345 × 1.356) ≈ 0.10 / 1.824 ≈ 0.055
```

Read the results the way a staff engineer reads them:

1. **Topic separation works:** the refund chunks score ≈0.99, the shipping chunk ≈0.05. Geometry is doing its job — the query's neighborhood is the refund region.
2. **The contradiction is invisible:** A ("30 days") and B ("45 days") are *equally* near the query — and, note, `cos(a, b) ≈ 0.997`: they are each other's nearest neighbors. Retrieval at k=1 will return whichever floats slightly higher, and the score carries zero signal about which is current. Currency is a payload/hygiene problem (L2 orphan GC), never a score problem.
3. **Compress the band and you have anisotropy:** shift all vectors toward a shared direction (add `[2, 2, 2, 2]` to each) and recompute — every cosine rises, the unrelated pair lands mid-band, and the *gap* between related and unrelated shrinks toward a few hundredths. That compressed band is what real 1536-dim spaces feel like, and it is why section 3.4 forbids universal thresholds.
4. **The fake-32 version of this example is the control group:** with the fake embedder, A, B, C, Q get hash-derived vectors; cosines are effectively arbitrary; no conclusion about topic survives. If you ever "verify retrieval quality" on the fake path, you have run this example with noise and written down the noise.

---

## 6. Anti-patterns — tutorial-grade vs portfolio-grade

| # | Tutorial-grade | Portfolio-grade | What the shortcut breaks |
|---|---|---|---|
| 1 | "Score above 0.7 means relevant" — universal threshold | Thresholds derived from *your* score distribution, re-derived per model/corpus; rank-based metrics first | Silent retrieval collapse after any model or corpus change (3.4) |
| 2 | Mixing embedding models (or versions) in one collection | One collection, one model; model change = full re-embed + recreate | Every query compares across universes; scores become noise (3.8) |
| 3 | Testing retrieval quality with the fake embedder | Fake for plumbing; OpenAI path + golden probe for semantics | "Verified" noise; demo-day surprise (3.5) |
| 4 | Judging the space by one lucky query | Nearest-neighbor audit + recall@k over the golden set | Distributional blind spots; overfitting to phrasing (3.9) |
| 5 | Assuming contradiction/negation/numbers are handled | Payload hygiene + later read-the-text stages (rerank/LLM, M3+) adjudicate truth | Confidently wrong citations: "30 days" served next to "45 days" (3.3) |
| 6 | Rounding/truncating scores in logs and evals | Full-precision scores; alert on the *distribution* | In a compressed band, you deleted the signal (3.4) |
| 7 | "Higher dimension = better" | Dimension matched to task; 32 proves plumbing, 1536 carries semantics; evaluate, don't assume | Cost and latency for zero measured gain |
| 8 | Embedding input silently differs from payload text | Documented decision: embed heading+body, store body — or embed body, knowingly | Unreproducible geometry; audits that can't explain neighborhoods (3.7) |
| 9 | Ignoring query–document asymmetry ("questions must look like answers") | Trust the training objective; measure per-query recall; roadmap rewrites are geometry tools | Premature query engineering; fixing the wrong layer (3.6) |
| 10 | No model provenance on points | `embedded_model` on every payload, checked during migrations | 2 a.m. archaeology; unverifiable "the reindex completed" claims (3.8) |

---

## 7. Questions

Answer in your own words, in writing. Reasoning beats terminology; the probing dimension is noted to calibrate depth, not to supply answers.

1. **(Comprehension — the arithmetic.)** Given `u = [3, 0, 4]`, `v = [6, 0, 8]`, `w = [0, 5, 0]`: compute `cosine(u, v)` and `cosine(u, w)` exactly. Then state, in one sentence each, what property of cosine each result demonstrates.
2. **(Comprehension — the boundary.)** A teammate writes a CI test asserting "the golden refund question retrieves the refund chunk" using the **fake** embedder. The test passes on their machine. Explain what the test actually proves, why its pass/fail is fragile, and what it would mean if it *failed* tomorrow with no code changes.
3. **(Comprehension — provenance.)** Why does schema validation (Qdrant enforcing vector dimension) *fail to protect* you from the most dangerous model-mixing bug? What does protect you, and where in M1 does that protection live?
4. **(Design — thresholds.)** Your PM asks for "a confidence cutoff so we never show low-quality results." Design the answer: what metric(s) you ship instead of a raw cutoff, how you would derive a threshold *if forced*, and what monitoring you attach so a future model upgrade can't silently empty your retrieval.
5. **(Design — geometry of chunking.)** Your corpus adds a 40-page policy PDF whose sections each run ~3,000 tokens. Propose two chunking strategies and argue their *geometric* consequences (centroid effects, neighborhood structure, citation granularity) — not their implementation difficulty. What probe settles the argument?
6. **(Design — migration.)** You must move the collection from OpenAI-1536 to a different 1536-dim model to cut cost. Write the migration plan: ordering, coexistence (if any), verification, rollback. Which payload fields earn their keep, and what breaks if you skip the golden probe until after cutover?
7. **(Production failure — the empty band.)** After a routine dependency upgrade (embedding client 1.x → 2.x, same model name), support reports the assistant "knows nothing" — every query returns zero results. Ingest runs green; the collection has points. The only other change in the deploy: the retrieval service's `score_threshold = 0.75` is still there from a tutorial. Construct the most likely causal chain, name the one log/plot you'd look at first to confirm, and give the fix plus the guard that prevents recurrence.
8. **(Production failure — the doppelgänger.)** Evals show recall@5 dropped from 0.83 to 0.50 overnight. Ingest was re-run last night on an unchanged corpus and completed in *half the usual time*. `ensure_collection` did not error. Give two distinct hypotheses that fit all three facts, the payload fields you'd inspect to discriminate them, and the first command/query you'd run. (Hint: half the time, same doc count, no schema error — where can time go?)

Answer these in your next message; then I'll give you feedback.

---

## 8. Optional exercise (inspection only — no new code)

**The fifteen-minute space audit (on paper, then against the repo).**

1. From `data/raw/sample/`, pick any document and write down, in words, what its 3 nearest neighbors *should* be (other docs? sections of itself?) if the space is healthy.
2. Open `data/eval/golden.jsonl`. For two questions, restate each as a geometric claim: "this query vector should land within the top-__ of chunks whose `source_path` is __." Note anything in the question phrasing that would make the claim hard (negation? numbers? cross-document answers?).
3. Write the exact checklist (fields, filters, counts) for a script that would run probe 1 and probe 2 from section 3.9 against the live collection. Do not write the script — the checklist is the exercise. Include which embedder must be active for the audit to mean anything, and what result would tell you the audit itself is broken.

---

## 9. Readings

**Repo:**

- `src/production_rag/retrieval/embeddings.py` — read the fake implementation until you can explain *exactly* why its geometry is noise, and why that noise is useful.
- `src/production_rag/retrieval/store.py` — the Cosine declaration; what `ensure_collection` does when the collection exists with a *different* config (preview of L4).
- `docs/data-model.md` — the payload contract, now readable as geometry provenance.

**External:**

- Reimers & Gurevych, *Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks* (2019) — the contrastive training idea behind section 3.1, from the source. Read the abstract and training objective; skip the architecture.
- Ethayarajh, *How Contextual are Contextualized Word Representations?* (2019) — the anisotropy evidence behind section 3.4. The figures alone re-calibrate your intuition about score bands.
- Qdrant documentation, **distance metrics** and **filtering** sections — the L4 preview; note how Cosine is implemented via normalized dot.

---

## 10. Bridge to L4 — Qdrant operations

You now know what the space *means*; L4 is about operating the machinery that searches it. Coming next: `ensure_collection` semantics and what actually happens on schema mismatch; HNSW as approximate nearest neighbors — what "approximate" costs recall and what the parameters trade; payload indexing and why filtering on `doc_id`/`source_path` is the query-time superpower L2 prepaid; scroll vs search for audits (you already designed both probes in section 8); and score-vs-rank operationalized into the first real retrieval evaluation against the golden set. Bring your section 7 answers — Q4 (thresholds) and Q8 (the doppelgänger) are L4's opening problems in disguise.

---

## Appendix A — Glossary

- **Embedding space** — the ℝⁿ a model maps text into; "the space" = that set plus its learned metric structure.
- **Cosine similarity** — `(u·v)/(‖u‖‖v‖)`; direction agreement, magnitude-blind.
- **Anisotropy** — embeddings occupying a narrow cone instead of the sphere; compresses usable scores into a high, narrow band.
- **Contrastive objective** — training signal that pulls related pairs together and pushes unrelated pairs apart; the source of "questions near answers."
- **Nearest-neighbor audit** — manual inspection of top-k neighbors of sample chunks to judge space health.
- **Golden probe** — using `golden.jsonl` as labeled query→region assertions; hand-rolled recall@k.
- **Model migration** — replacing the embedding model; always a full re-embed because spaces are mutually incompatible.
- **Plumbing vs semantics** — what the fake embedder can test (wiring, determinism, algebra) vs what only a real model can test (neighborhoods, recall).

## Appendix B — Self-check before you write your answers

- [ ] I can compute a cosine by hand and say what normalization removes.
- [ ] I can explain why "45 days" and "30 days" are neighbors — and why that's correct behavior.
- [ ] I can state the fake embedder's test boundary as a table, not a vibe.
- [ ] I can explain anisotropy as "the band," and why thresholds are derived, never copied.
- [ ] I can state the one-collection-one-model rule and the migration consequence.
- [ ] I can describe both probes from 3.9 without looking.

## Appendix C — Interview drills (rapid-fire)

- **"Why cosine?"** — "Chunk length varies and shouldn't dominate relevance; cosine normalizes magnitude, keeps direction. Dot would let length leak in; Euclid would penalize it."
- **"Your retrieval returns contradictory chunks side by side. Bug?"** — "Correct geometry. Embeddings encode aboutness, not truth; currency and contradiction are adjudicated by payload hygiene and read-the-text stages downstream."
- **"How do you know your embedding space is healthy?"** — "Two probes: nearest-neighbor audit on random chunks, and recall@k over a golden set. Both cheap, both pre-metric."
- **"Threshold for relevance?"** — "Derived from my score distribution per model and corpus, monitored as a distribution, never copied from a tutorial. Rank-based metrics are primary."
- **"Swap embedding models to save money?"** — "Full re-embed; spaces are incompatible even at equal dimension. Plan, probe with the golden set pre-cutover, recreate the collection, audit via the `embedded_model` payload field."

---

*End of L3. When you answer the questions in section 7, I'll give you corrections and then L4.*
