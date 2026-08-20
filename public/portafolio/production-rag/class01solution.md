# Lesson L2 — Model Answers (class01, Exercises 1.1–1.8)

**Companion to:** `class01.md` (book-style chapter) — read only *after* writing your own answers. Exercise numbering: Q1–Q8 below correspond to Exercises 1.1–1.8 of the chapter; Exercise 1.9 is the self-guided inspection audit and needs no key.
**How to use:** compare each of your answers against the model below, then against the "grading notes" at the end of each section. Self-grade honestly: ✓ solid / ~ partial / ✗ misconception. The point is calibration, not comfort.

---

## Q1 — Double ingest on an unchanged corpus (comprehension)

**Model answer.**

Run one: the pipeline loads each markdown file into a Document, chunks it structure-aware, computes `content_sha256` per chunk, derives `point_id = uuid5(source_path, chunk_index, content_sha256)`, embeds every chunk, and upserts all ~66 points. Collection holds 66 points.

Run two, unchanged corpus:

1. **Load and chunk are deterministic** — same Documents, same chunks, same `chunk_index` values, same hashes.
2. **Point IDs are identical** — uuid5 of identical inputs. Determinism lives in the pipeline, not in the database.
3. **Hash-gating skips the embedding calls.** On the OpenAI path, zero new embedding requests: the chunks' hashes are unchanged, so there is nothing new to embed. On the fake path, the vectors are recomputed but are bit-identical, so it makes no difference.
4. **Upsert overwrites the same point IDs with identical content.** Qdrant upsert semantics: existing ID → replace, not duplicate.
5. **Final state:** same 66 points, same IDs, same vectors, same payload values — **except `ingest_run_id`**, which legitimately changes because it records the provenance of the last write, not the identity of the point.

The second run is a no-op on collection state. That is idempotency.

**Grading notes.** A ✓ answer separates the two mechanisms: deterministic IDs (no duplicates) vs hash-gating (no re-embedding). Conflating them — "idempotent so nothing is recomputed" or vice versa — is the classic ~. A ✗ answer claims duplicates appear, or claims nothing at all happens on run two (files not read, hashes not computed — the pipeline still does the read/chunk/hash work; it skips the *embedding and state change*).

---

## Q2 — `content_sha256` vs `ingest_run_id` (comprehension)

**Model answer.**

They answer different questions at different granularities:

- **`content_sha256`** is per-point and *timeless*: "Does this exact chunk text currently exist in the corpus?" It is an input to identity (the uuid5) and the gate for skip-unchanged work. It lets you detect, from the store alone, whether a point's content is still current — a hash seen in the store but not in the latest run marks an orphan.
- **`ingest_run_id`** is per-run and *temporal*: "Which execution of the pipeline last wrote this point?" It enables run-level auditing (what did the 3 a.m. cron do?), run-diffing for a future purge pass (points whose run_id ≠ latest run are stale), and incident forensics (correlate a bad batch of points to one execution).

Neither substitutes for the other: the hash says nothing about *when* a point was written or by which run (identical content rewritten by ten runs keeps one hash); the run ID says nothing about *what* the content is (two points from the same run can carry completely different text, and an unchanged point rewritten by the latest run shares the new run_id with genuinely new points). Identity needs the hash; audit needs the run ID.

**Grading notes.** ✓ requires the identity-vs-audit distinction and at least one concrete use each (orphan detection for the hash, run diffing/forensics for the run ID). "Both are for tracking changes" is a ~. Claiming `ingest_run_id` breaks idempotency (it doesn't — payload overwrite on the same ID is still one point) is a ✗ worth correcting immediately.

---

## Q3 — Why the named vector `dense` (comprehension)

**Model answer.**

The concrete M2 event is **hybrid retrieval**: a sparse vector (BM25/SPLADE-style) will join the dense one, with results fused (RRF). Qdrant supports multiple named vector slots per point. By declaring the slot `dense` from day one, M2 becomes an *addition*: create the second named vector (`sparse`), add a second embedding path, fuse at query time. Existing points, IDs, payload, and query code survive.

If M1 had used an anonymous single vector, adding a second vector is a schema change, and Qdrant collections don't casually mutate their vector config — M2 would have to: create a *new* collection with the two-vector schema, re-embed/re-ingest the entire corpus into it, migrate query code, and cut over (blue/green) or accept downtime. That is a full collection migration for what should have been a feature addition.

The general principle: **schema decisions are cheapest before data exists.** Naming the vector costs one string; retrofitting it costs a migration.

**Grading notes.** ✓ names the M2 hybrid event *and* the concrete migration cost of the alternative. Mentioning hybrid without the migration story is a ~ — it shows pattern-matching, not mechanism. ✗: "it's just a naming convention" or "so queries can specify which vector" (true but secondary — queries today only have one choice).

---

## Q4 — Incremental ingest at 40,000 docs (design)

**Model answer** (one strong design; others defensible).

**Change detection.** Per run: load all docs, chunk, hash. Keep a manifest (or query the store scrolled by `doc_id`) of the previous run's `(doc_id, chunk_index, content_sha256)` tuples.

- **Unchanged chunks** (hash present in both runs): skip embedding; optionally touch nothing. Cost ≈ zero.
- **New/changed chunks** (hash not seen before): embed and upsert under their new uuid5 IDs.
- **Deleted documents**: a `doc_id` present in the previous manifest but absent from the current corpus listing → delete all its points by `doc_id` filter. This is the piece everyone forgets; *upsert-only pipelines cannot see deletions* because nothing about a deleted file flows through the pipeline.
- **Orphan GC**: a point in the store whose `doc_id` exists but whose `content_sha256` wasn't produced this run → stale version of an edited chunk → delete. Practically: diff store state (scroll payloads) against this run's hash set, or stamp points with `ingest_run_id` and delete points for touched `doc_id`s whose run_id predates this run.

**New failure modes introduced** (any two):

1. **Manifest/store desync** — if the run crashes after embedding but before recording hashes, the next run's diff is wrong: you either re-embed (waste) or skip points that were never upserted (silent data loss — the nasty direction).
2. **GC false positives** — a transient corpus-read failure (network mount hiccup) makes every document look "deleted"; a naive GC then wipes the collection. Mitigation: refuse to delete more than X% of points in one run without a `--force` flag.
3. **Partial-failure skew** — if embedding fails for 3 of 5,000 changed chunks and you upsert the rest, the store now mixes versions; recall degrades invisibly until someone notices evals slipping.
4. **Concurrent runs** — two overlapping ingests interleave deletes and upserts; last-writer-wins per point, but GC from the older run can delete the newer run's fresh points. Need a run lock.

**Grading notes.** The bar for ✓: hash-gated skip, an explicit *deletion* mechanism (this is the discriminator — most answers omit it), an orphan story, and two *self-inflicted* failure modes. Designs that re-embed nightly "because it's simpler" are legitimate **if** costed (24M-token arithmetic from section 3.7) — uncosted "just reindex" is a ~. ✗: any design that still can't explain where deletes go.

---

## Q5 — 200-token vs 800-token chunks for this corpus (design)

**Model answer.**

**Case for ~200 tokens:** finer retrieval granularity. A question about "refund processing time" retrieves the two sentences that answer it and nothing else — the embedding is *about* one idea, so its nearest-neighbor match is sharp; the LLM's context window (when generation ships) is spent on signal; citations point at a tight span. Cost bearer: **recall on cross-cutting questions** — an answer spanning three ideas may need three chunks in the top-k, and dense retrieval returns a fixed k; also more points (≈4×), so more storage and more search candidates, and per-chunk context (which doc, which section) must come from the payload because the text itself may not carry it.

**Case for ~800 tokens:** self-contained chunks. Context survives inside the text — definitions, qualifications, the heading's topic words. Fewer points, cheaper embed/storage, and cross-cutting answers arrive in one retrieval. Cost bearer: **precision** — the embedding averages several ideas (section 3.2: "similar to everything, match for nothing"), the retrieved chunk floods the LLM context with off-topic text, and citations become mushy ("somewhere in this 800-token blob").

**For this specific corpus** — short markdown docs, heading-rich, on RAG topics, with a citation requirement and ~12 golden questions of factoid style — the balance favors the small end of the range, *with heading context preserved in the payload* to compensate for lost surrounding context. But the portfolio-grade answer refuses to settle it by rhetoric: **the evidence is the golden set.** Run recall@k against `golden.jsonl` at both sizes (that eval seam is exactly what M1 built), and let the corpus's own query distribution decide. Chunk size is a hypothesis until an eval adjudicates.

**Grading notes.** ✓ assigns each size's cost to a *specific downstream stage* and ends on "measure with the golden set." Symmetric pro/con lists with no corpus-specific reasoning are ~. ✗: citing a universal "best" size from a blog post, or claiming bigger chunks are "better for the LLM" without naming the precision/recall trade.

---

## Q6 — Defending the fake embedder (design)

**Model answer.**

**Two reasons the deterministic fake is better:**

1. **End-to-end determinism.** The fake is an implementation, not a recording: *any* input text produces a stable vector. Tests can assert on upserted values, chunk-to-vector flow, and ID/idempotency behavior for inputs nobody prerecorded — new fixtures, property-style tests, refactored chunkers. Recorded fixtures only cover the exact texts someone remembered to capture; the first new test input either fails or silently misses the API call shape you meant to verify.
2. **Zero secrets, zero network, zero cost — structurally.** CI runs the full pipeline with no API key in the environment, no flake from rate limits or provider outages, and no bill. With fixtures, the OpenAI *client* is still in the test path: you are testing your mocking library's fidelity to a network protocol instead of your pipeline. The fake tests *your* code; fixtures test *your recording of theirs*.

**The legitimate counterargument:** fixtures (or a contract test against the real API) verify the *integration* — request shape, response parsing, dimension handling, auth headers. A fake embedder, by construction, cannot catch the day OpenAI changes the API or your client mis-sends the batch. The mature resolution is not either/or: fake for the offline unit suite, plus a small, opt-in integration layer (the same philosophy as `RUN_QDRANT_TESTS=1` — real dependency, gated, run deliberately).

**Grading notes.** ✓ requires the mock-vs-fake distinction (interactions vs flowing outputs) and a *genuine* steelman — "fixtures don't test semantics" is the honest concession. Two restatements of "it's free" are a ~. ✗: "fixtures are always wrong" (dogma) or agreeing with the teammate because "real API = real testing" (misses determinism and CI economics).

---

## Q7 — The directory move that zeroed evals (production failure)

**Model answer.**

The causal chain:

1. The corpus moves from `data/raw/sample/` to `data/raw/corpus/`, so every document's `source_path` changes (e.g. `sample/rag-chunking.md` → `corpus/rag-chunking.md`).
2. `source_path` is an input to the uuid5 — so **every chunk mints a new point ID**, even though not one byte of content changed. The upsert writes ~66 *new* points. (Whether the old 66 linger depends on whether the run also recreated the collection; either way the new points carry the new paths.)
3. The golden set still says `expected_source_paths: ["sample/rag-chunking.md", ...]`. Scoring compares payload `source_path` strings against those expectations — **string equality**.
4. Retrieval itself may be perfect: the right chunks come back, with the right text. Every single one fails the string comparison. Recall ≈ 0 across the board.

**Why no exception was raised:** nothing in this chain is an error. The paths exist, the files load, the embeddings embed, the upserts upsert, the eval harness runs. Path drift is a *semantic* breakage — a contract violation between ingest's output format and the golden set's recorded expectations — and contracts don't throw exceptions; they silently produce wrong answers. This is the generalizable lesson: **the most dangerous bugs in data pipelines are type-correct and value-wrong.**

**The two cheapest fixes:**

1. Update `golden.jsonl`'s `expected_source_paths` to the new corpus-relative paths (mechanical; the paths are data, not code).
2. Better, structural: treat `source_path` as a protocol field — pin its format with a test (a known fixture doc must produce exactly its expected `source_path` and point ID), so a corpus move fails loudly in CI instead of silently in evals. If the corpus root itself is configurable, keep `source_path` relative to that root so moves *inside* the corpus are the only breaking changes.

**Grading notes.** ✓ requires the uuid5 connection (IDs change *without* any content change — that's the subtle half) and the string-equality eval mechanism, plus the "no error because nothing errored" insight. Answers that stop at "paths didn't match" are ~. ✗: blaming the retriever, or suggesting absolute paths would have helped (they make it strictly worse — machine-dependent too).

---

## Q8 — The stale "30 days" citation (production failure)

**Model answer.**

**How it happens.** A week ago `refund-policy.md` said "30 days"; ingest embedded it and wrote point P_old with `content_sha256 = H_old`. The file was edited to "45 days". Nightly ingest recomputes the chunk, gets `H_new ≠ H_old`, derives a **new** uuid5, and upserts P_new ("45 days"). Nothing in M1 deletes P_old — upsert-only pipelines have no deletion path, and the orphan was named M1 debt. The collection now contains both. "30 days" and "45 days" are near-identical embeddings (section 3.4: geometry encodes topic, not truth), so retrieval happily surfaces P_old — and a generator would cite a superseded policy with full confidence.

**The confirming query.** Scroll/query Qdrant with a payload filter on `doc_id = "refund-policy.md"` (or `source_path`), returning `text`, `content_sha256`, and `ingest_run_id`. If the store holds two points for the same `doc_id` + `chunk_index` with different hashes — one matching "30 days", one "45 days" — the orphan is confirmed. (Compare with what the current file hashes to, to identify which point is current.)

**The minimal correct fix, in M1 terms.** Two parts: (1) immediate — delete P_old by point ID, or `--recreate-collection` and re-ingest (cheap at 66 chunks; the honest M1-era tool). (2) structural — ship the roadmap purge pass: after each run, for every touched `doc_id`, delete points whose `content_sha256` was not produced by this run (the `ingest_run_id` diff from Q2/Q4). And the README/runbook should state the interim discipline — recreate after corpus edits — so the failure mode is operationally closed even before the GC ships.

**Grading notes.** ✓ needs all three: the orphan mechanism via hash-driven ID change, a *specific* confirmation query (payload fields named, filter named), and a fix that distinguishes "stop the bleeding now" from "close the class of bug." Explaining the orphan but hand-waving the confirmation ("I'd check the DB") is a ~. ✗: proposing to make chunk IDs content-independent ("just overwrite by doc+index") without noting that this silently reuses IDs across chunker changes — or any answer that doesn't notice both policy versions are *retrievable simultaneously*.

---

## Mastery rubric (self-grade)

- **7–8 ✓:** staff intuition on this topic. You reason about ingest as a *system* (identity, cost, contracts), not as a script. Ready for L3.
- **4–6 ✓:** practitioner. Mechanics are mostly sound; watch the design answers — the gaps are usually *deletions/GC* and *costing your own proposal*. Ready for L3; revisit Q4's model answer in a week.
- **≤3 ✓, or any ✗ on Q1–Q3:** the foundations aren't load-bearing yet. Reread `class01.md` section 3 (especially 3.3 and 3.8), redo the Appendix B self-check, and rewrite the missed answers before asking for L3.

**The two red flags, regardless of total:** weakness on **idempotency mechanics** (Q1/Q3) or on **payload-as-citation-contract** (Q2/Q8). Those two ideas carry all of M2–M4. If either wobbled, the fix is 10 minutes in section 3, not a new lesson.

---

*End of L2 answer key. When you're calibrated, class02.md (L3 — Embedding geometry) is next.*
