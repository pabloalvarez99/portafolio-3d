# Chapter 1 — Production Ingest

*Production RAG Engineering — a project-based course built on the `production-rag` repository*
*Lesson L2 · Anchor: milestone M1 (dense-only ingest, just shipped)*

---

There is a particular kind of incident that every team running retrieval in production eventually meets. A user asks a question the system should answer easily. The retriever returns plausible text. The answer is wrong — confidently, citably wrong — and the postmortem ends somewhere nobody thought to look: not the model, not the prompt, not the database, but the Tuesday-afternoon pipeline that turned documents into vectors three weeks earlier. A splitter cut a policy paragraph in half. A path was absolute on one machine and relative on another. An edited document was re-embedded under a new identity while its stale twin kept answering questions. Every layer downstream performed flawlessly on top of poisoned input.

This chapter is about that pipeline. Ingest — the stage that loads documents, cuts them into chunks, embeds them, and writes them to the vector store — is the least glamorous stage of a RAG system and the one that decides its ceiling. It is also the only stage that spends money in bulk: a query costs one embedding, while a careless re-ingest of a large corpus costs a corpus's worth of embeddings, every time, forever. The thesis of this chapter is simple enough to state in one sentence and rich enough to fill it: **ingest is a deterministic, idempotent, observable contract with every stage that comes after it — and in the `production-rag` repository you just shipped, that contract already exists in code.** Our job here is to read your own M1 milestone the way a staff engineer would: not as "it works," but as a set of deliberate design decisions, each with a trade-off, each with a named debt, each with a downstream consumer who will someday be grateful or furious.

By the end of the chapter you should be able to do five things. Explain the document → chunk → point → payload model and why each layer changes for different reasons. Design an idempotent upsert scheme from content hashing and deterministic IDs, and predict its exact behavior when the corpus is unchanged, edited, shrunk, or re-chunked. Critique tutorial-grade ingest and name precisely which downstream stage each shortcut corrupts. Defend the fake-embedder/OpenAI-embedder split as testing and cost architecture rather than toy code. And reason about ingest economics — batching, token estimation, skip-unchanged, full reindex — at the level of a design document. The exercises at the end of the chapter test each of these; answer them in writing, from memory, before consulting the answer key in `class01solution.md`.

A note on scope before we begin. Everything taught as *live* in this chapter exists in M1: the dense-only pipeline, the two embedders, the stable point IDs, the payload schema, the CLI, the offline test suite, the golden set seed. Sparse retrieval, hybrid fusion, reranking, generation with citations, the query endpoint, and Ragas-in-CI are roadmap — they appear here only to justify decisions M1 already made. Every factual claim in this chapter is verifiable in the repository in minutes: the pipeline lives in `src/production_rag/ingest/`, the embedding seam in `src/production_rag/retrieval/embeddings.py`, the store in `src/production_rag/retrieval/store.py`, the collection is `production_rag` with a named vector called `dense` under Cosine distance, the corpus is nine markdown files in `data/raw/sample/`, and the dry run produces roughly sixty-six chunks.

## 1.1 Why this chapter comes first

The ordering of this course is not arbitrary, and neither is the ordering of the milestones. M1 is ingest because every later milestone is a *consumer* of what ingest wrote, and this chapter comes first for the same reason. Follow the dependency chain forward and the point makes itself.

M2 will add sparse vectors and hybrid fusion over the chunks M1 produced. If the chunks are bad, hybrid search gives you two retrieval mechanisms finding garbage instead of one — fusion cannot average away a poisoned candidate set. The reranker after that reorders candidates; it cannot resurrect an answer that chunking destroyed, because a reranker only sees what retrieval returns. Generation with citations can only cite the fields ingest chose to store: if `heading` never made it into the payload, no prompt engineering will ever produce a section-level citation. And the evaluation harness measures retrieval against `data/eval/golden.jsonl`, whose expected answers are recorded as `source_path` strings — strings that ingest itself wrote into the payload. A drift in path format and every eval scores zero while retrieval is secretly fine.

The economic argument compounds the architectural one. Consider the asymmetry. A single user query embeds a few hundred tokens and runs one vector search — fractions of a cent. A full re-ingest of a fifty-thousand-document corpus embeds perhaps four hundred thousand chunks. Now multiply by a nightly cron job written by someone who re-ingests everything "to be safe," with no change detection: a one-time cost has become a permanent tax that scales with the size of the corpus rather than with any value delivered. The concrete arithmetic for a mid-size corpus makes it tangible: ten thousand documents become roughly eighty thousand chunks at perhaps three hundred tokens each — twenty-four million tokens. At a representative embedding price, that is on the order of fifty cents per full pass, which sounds trivial until it runs nightly against an unchanged corpus and buys nothing. The point is never the dollar figure; it is that an ungated pipeline converts cost into rent.

Which yields the sentence to carry through the rest of this book: **bad ingest is poison upstream of every metric you will ever compute.** A recall@5 of 0.40 might mean your retriever is weak — or it might mean ingest cut every paragraph mid-sentence and the answers no longer exist as retrievable units. You will not be able to tell these apart from the metric. You can only tell them apart if ingest was built to be inspected.

## 1.2 What "production ingest" actually means

Here is the working definition, and it is worth parsing word by word: production ingest is a **deterministic, idempotent, observable** pipeline that transforms raw documents into **addressable, citable, recomputable** points in a vector store — such that running it twice on the same input is a no-op, running it on changed input touches only what changed, and every point carries enough metadata to be traced back to its source by a human, an eval harness, or a generator that does not exist yet.

Four adjectives carry the load. *Deterministic* means same input, same output, on any machine, on any run — no randomness in identifiers, no dependence on wall-clock time, absolute paths, or dictionary ordering. *Idempotent* means the second run over the same corpus is a no-op on collection state. *Observable* means you can answer "what did the last run do?" from artifacts — counts, run identifiers, payload fields — rather than by re-running it and reading logs. And *recomputable* means the collection is a derived artifact: given the corpus and the code, you can destroy the store and rebuild the same thing. The source of truth is the corpus plus the pipeline, never the database.

The contrast case is the notebook version of this chapter, which fits in one sentence: "I loaded a PDF, split it, embedded it, and got vectors." That sentence hides every decision that matters. What identifier did each vector receive? What happens on the second run — duplicates? Can chunk seven be traced to page three of a specific file? What did it cost, and what will the next run cost? When one sentence in the source changes, what exactly happens? The notebook answers none of these because it was never asked. Production ingest is the same four verbs — load, chunk, embed, upsert — with all of the questions answered in code. That is the entire difference, and it is why "I built a RAG in a weekend" impresses no one at the staff level while "my ingest is idempotent and hash-gated, and here is the test that proves it" does.

## 1.3 The anatomy: documents, chunks, points, payloads

Four nouns structure everything in this chapter, and the discipline is in keeping them separate, because they have different lifecycles and different owners of truth.

A **document** is the raw artifact as loaded: full text plus provenance — a source path, perhaps a title. It exists in memory during the run and is never what you store. Documents are the unit of human authorship and filesystem organization, and nothing downstream ever retrieves one.

A **chunk** is a retrievable unit of text derived from a document. This is the granularity your retriever will ever see; users do not retrieve documents, they retrieve chunks. Every retrieval-quality decision you make is ultimately a chunking decision wearing other clothes.

A **point** is the store-level record: an identifier, one or more named vectors, and a payload. A chunk becomes a point when it is paired with its embedding. The point is the unit of storage, update, and deletion — the database knows nothing about your documents and chunks except what points tell it.

A **payload** is the metadata sidecar attached to the point, and it is what turns a vector-search hit into something *usable*: the text itself for the future generator's context window, the source path and heading for citations, the content hash for idempotency forensics, the run identifier for auditing.

Why insist on the separation? Because the layers change for different reasons. You re-chunk when retrieval quality disappoints, without changing the embedding model. You swap embedding models — the M1 fake at dimension 32, OpenAI at 1536, something better next year — without re-chunking. You migrate vector databases without touching either. You add payload fields for a new consumer without re-embedding. The most common staff-level review comment on junior ingest code is *"you conflated the chunk with the point"* — and the tell is a pipeline where changing the chunk size forces a full re-embed because the chunker and the embedder share one data structure. Keep the boundaries clean and each stage becomes independently testable, which is precisely how M1's test suite is organized.

## 1.4 Chunking: where retrieval quality is actually decided

The naive splitter cuts every N characters with overlap. It does not know what a sentence is, let alone a heading. Structure-aware — recursive — splitting exists because semantic boundaries and character boundaries almost never align. The algorithm tries the coarsest separator first, section headings and paragraph breaks, and recurses to finer ones — sentences, then hard character cuts — only when a block still exceeds the size budget. The intent is that every chunk should be the largest coherent unit that fits, not an arbitrary slice of a byte stream.

The failure modes are four, and each has a recognizable downstream signature. Chunks **too small** — a fragment like "It should be noted that" — give the embedding model almost no semantics to encode; the nearest neighbors of noise are noise, and retrieval returns confetti. Chunks **too large** — two thousand tokens spanning three topics — produce an embedding that is the average of everything and therefore the match of nothing specific, while the retrieved text drowns the future generator's context window in irrelevance. **Mid-sentence cuts** split an answer across two chunks so that neither ranks well alone; recall collapses on exactly the questions that matter. And **lost headings** strip topical context: "Refunds are processed within five days" — of *what*? The heading carried the topic, and it vanished into a character window.

Headings deserve emphasis because they do double duty. As *embedding context*, a chunk conditioned on its heading retrieves well for questions phrased at the topic level even when the body never repeats the topic word. As *citation context*, a payload `heading` field lets the eventual generator name a section instead of a bare filename. This is why M1 carries `heading` as a first-class payload field rather than hoping the text happens to contain it.

One calibration before moving on: chunk size is not a correctness parameter but a retrieval-quality parameter whose optimum depends on your corpus, your embedder, and your query distribution. Anyone who tells you "512 tokens is best" without reference to an evaluation is quoting a blog post, not engineering. The portfolio-grade move is to pick a defensible default, expose it in configuration — M1 puts it in `configs/default.yaml` — and let the eval harness tune it with data in a later milestone.

## 1.5 Identity: content hashing and the idempotent upsert

Here is the heart of the chapter, and the mechanism M1 gets right. Every chunk's identity is derived, deterministically, from three inputs:

```
point_id = uuid5(namespace, source_path + chunk_index + content_sha256)
```

Each input earns its place. The source path says which document; the chunk index says which position within it; the content hash says *what the chunk actually says*. That third input is the one that turns identity into content-addressing, and its behavior is best understood by walking the four scenarios that production will inevitably produce — being able to do this cold is what interviewers probe.

**The unchanged corpus, re-ingested.** Same text yields the same hash, the same uuid5, and an upsert that targets the same point and overwrites it with identical data. The collection is unchanged, modulo the run identifier in the payload — which legitimately changes, because it records the provenance of the last write rather than the identity of the point. Run the CLI ten times and the tenth collection equals the first. That is idempotency, and it is worth pausing on *which* mechanism delivers which guarantee, because confusing them is the most common wrong answer in this entire chapter: deterministic IDs prevent *duplicates*, while hash-gating prevents *re-embedding*. Two mechanisms, two problems.

**One sentence edited.** The edited chunk's hash changes, its point ID changes, and the upsert writes a *new* point. Unedited chunks keep their identities and are skipped. But the old version of the edited chunk is not deleted — it lingers as an **orphan**: a point whose content no longer exists in the corpus, still retrievable, still citable, still wrong.

**A document deleted.** Nothing in a pure upsert pipeline ever deletes. Every point of the departed document becomes an orphan, because nothing about a deleted file flows through a pipeline that only reads what exists.

**The chunker configuration changed.** Boundaries shift, indices and hashes change wholesale, and you mint what is effectively a second collection's worth of new points on top of the old. This is the orphan storm, and it is why structural changes belong behind `--recreate-collection` rather than behind a hopeful re-upsert.

The honest summary deserves its own emphasis: **stable IDs give you idempotent writes, not automatic deletes.** M1 accepts this as named debt, and the README says so. The later fix is a garbage-collection pass — after ingest, delete points whose document still exists but whose hash did not appear in the latest run, diffable via the run identifier — or simply recreate the collection after structural changes. Naming your debt in the README is a portfolio feature. Pretending it does not exist is a red flag that any senior reviewer will find in thirty seconds.

And the implementation detail to carry into every future system: uuid5 is deterministic and derived from content; uuid4 is random. Any ingest that mints random identifiers per run has *defined idempotency away* — the second run inserts a duplicate of every point, and the database will happily store them all. If you take one line of code's worth of wisdom from this chapter, take that one.

## 1.6 Embeddings as geometry — the first pass

Chapter 2 opens the embedding space fully; here we need only the contract. An embedding model is a function from text to ℝⁿ trained so that semantically similar texts land near each other under cosine distance. The math fits on an index card:

```
cosine(u, v) = (u · v) / (‖u‖ · ‖v‖)
```

Direction agreement, magnitude discarded. A chunk that says something once and a chunk that says it at twice the length score as similar — which is what you want when chunk length varies but importance does not. What the guarantee covers is *aboutness*; what it pointedly does not cover is *truth*. "The refund window is thirty days" and "the refund window is forty-five days" are near-neighbors — arguably nearer to each other than either is to any correct statement about shipping. Retrieval proposes candidates on the right topic; adjudicating which is current and correct is the job of stages that read the actual text.

This framing explains the **fake embedder**, which is not a toy and which you should be able to defend under hostile questioning. The fake is deterministic, thirty-two-dimensional, and free; its role is architectural. It lets the entire plumbing — chunking, hashing, upsert, idempotency — be tested offline, deterministically, at zero cost, in CI, with no secret in the environment. It enforces that the pipeline depends on an embedder *interface* rather than on OpenAI. A fixture-based mock can verify that a call happened; the fake is a genuine implementation whose outputs flow through the whole system and can be asserted on. If your pipeline only works with a live API key, you do not have a pipeline; you have a demo with a secret dependency. What the fake can never test is semantics — whether the refund question retrieves the refund chunk — but that boundary is Chapter 2's subject, table and all.

## 1.7 Designing for consumers that do not exist yet

Two M1 decisions look like over-engineering until you price their alternatives. Both are instances of the same principle: **write the data your future consumers need at the moment it is cheapest to write**, which is at ingest, the only stage that ever sees the original document structure.

The first is the **named vector**. Qdrant lets one point carry several vectors in named slots, and M1 writes to a slot called `dense` even though no sparse vector exists. If M1 had used an anonymous single vector, then M2's hybrid retrieval would require a schema change — in practice a new collection, a full re-ingest, and a query-code migration. By naming the vector now, M2 becomes an addition: a second slot, a second embedding path, a fusion combiner. Schema decisions are cheapest before data exists and most expensive after.

The second is **payload-first design**. Every field a future consumer will need is written today: `text` for generation's context; `source_path`, `title`, `heading`, and `chunk_index` for citations; `content_sha256`, `doc_id`, and `ingest_run_id` for orphan collection and audit; `token_count_est` for cost accounting and chunk-size tuning; `embedded_model` for provenance on the day you migrate models. Retrofitting one payload field onto a hundred thousand existing points is a migration job. Writing it now is one line.

State the citation contract explicitly, because you will be asked to: **for every retrieved point, the system must be able to name the document, the section, and the chunk it came from.** A retrieved point that cannot be traced is not a search result; it is an anonymous assertion.

## 1.8 Incremental ingest versus full reindex

Two legitimate philosophies exist, and choosing between them is a design decision, not a personality trait.

The **incremental** philosophy hashes everything, embeds only what is new or changed, and collects garbage explicitly. Its steady-state cost is proportional to what changed; its correctness surface is large — orphans, deletions, chunker changes, hash bugs — and its operational complexity is real. The **full reindex** recreates the collection and re-embeds everything: cost proportional to the corpus on every run, but a correctness surface so small that the collection always equals the corpus by construction.

M1's position is the mature one, and it is worth being able to say why. The pipeline is *structurally* incremental-capable — stable IDs and hashes make skip-unchanged possible — but *pragmatically* it leans on full reindex for anything structural, via `--recreate-collection`. Correctness of the simple path first; optimization of the incremental path when corpus size demands it. Reversing that order — building clever incremental machinery over a nine-document corpus — is résumé-driven development.

## 1.9 The economics: batching, tokens, retries, and failure

On the OpenAI path, the embedding call is a scarce, fallible, metered resource, and the pipeline treats it as one. Texts are **batched** per API call rather than sent one at a time, because per-call overhead dominates at small batch sizes while provider limits cap the top end. Tokens are **estimated** — `token_count_est` is in the payload for a reason — so that cost accounting happens before the invoice and the chunker's size budget is validated against reality. Unchanged chunks are **never re-embedded**; the hash gate from §1.5 is also the cost gate. Transient failures get **retries with backoff**, because rate-limit responses are normal at batch scale and a retry without backoff is a denial-of-service attack on your own quota.

And failure atomicity is decided before it happens, not during the incident: if embedding fails for three of sixty-six chunks, does the run upsert sixty-three, or fail? A half-written collection that *looks* complete is worse than an honest failure — it degrades evals in ways that point at the retriever. M1's answer is discoverable in the code and the runbook, which is where such answers belong.

The fake path exists so that every piece of this machinery — batching, retry policy, hash gating — is testable without a network. Cost machinery that can only be exercised against a paid API is cost machinery you will discover is broken on the invoice.

## 1.10 The pipeline in the repository

Theory now maps to paths. The data flow, annotated with where each concept lives:

```
data/raw/sample/*.md
        │
        ▼
   ┌─────────┐   Document(content, source_path, title)
   │  LOAD   │   source_path normalized HERE — corpus-relative, POSIX
   └────┬────┘
        ▼
   ┌─────────┐   Chunk(text, heading, chunk_index, token_count_est)
   │  CHUNK  │   heading-aware split; size budget from configs/default.yaml
   └────┬────┘
        ▼
   ┌─────────┐   content_sha256 → uuid5(source_path, chunk_index, hash)
   │  HASH   │   ← idempotency lives HERE, not in the database
   └────┬────┘
        ▼
   ┌─────────┐   fake (dim 32, deterministic) │ openai (dim 1536, paid)
   │  EMBED  │   same interface → retrieval/embeddings.py
   └────┬────┘
        ▼
   ┌─────────┐   ensure_collection("production_rag", vector "dense", Cosine)
   │  UPSERT │   point = { id, vector.dense, payload }   → retrieval/store.py
   └────┬────┘
        ▼
   Qdrant — collection is a DERIVED artifact; corpus + code can rebuild it
```

The loader builds Documents; the chunker turns them into heading-aware chunks with indices and token estimates; the hashing stage derives content fingerprints and deterministic point IDs; the embedding seam offers the fake and OpenAI implementations behind one interface; the store ensures the collection and upserts points. Configuration lives in `configs/default.yaml`; the corpus in `data/raw/sample/`; the golden set seed in `data/eval/golden.jsonl`; the test suite runs offline by default with Qdrant integration gated behind `RUN_QDRANT_TESTS=1`.

One field deserves its own subsection because it breaks everything while looking like hygiene.

### The discipline of `source_path`

The rule is: corpus-relative, normalized paths, always. Relative, because an absolute path ties every point to one machine's filesystem layout — the same document ingested on your laptop and in CI would receive different source paths, hence different uuid5 inputs, hence different point IDs and a collection full of duplicates. Normalized, because `./refund-policy.md`, `refund-policy.md`, and `data/raw/sample/refund-policy.md` are three different strings to a hash and three different strings to an eval's string-equality check. And the eval dependency is the sharp edge: the golden set records expected source paths, and scoring compares them against payload values *as strings*. If paths drift — a renamed directory, a flipped separator, a corpus refactor — every golden question silently scores zero and you will spend a week fixing a retriever that was never broken. Treat any payload field that participates in identity or in eval comparisons as a *protocol field*: its format is a contract, changes are breaking changes, and it deserves a test that pins the format.

## 1.11 A document's journey, end to end

Abstraction now becomes concrete. Follow one fictional but realistic corpus member, `data/raw/sample/refund-policy.md`:

```markdown
# Refund Policy

Customers may request a refund within 30 days of purchase.
Digital goods are refundable within 14 days of purchase.

## Processing

Refunds are issued to the original payment method only.
Processing takes up to 5 business days after approval.
```

**Load.** The loader produces a Document: full content, `source_path = "refund-policy.md"` relative to the corpus root, `title = "Refund Policy"` from the H1.

**Chunk.** Heading-aware splitting yields two coherent chunks. Chunk 0, under heading "Refund Policy": *"Customers may request a refund within 30 days of purchase. Digital goods are refundable within 14 days of purchase."* Chunk 1, under heading "Processing": *"Refunds are issued to the original payment method only. Processing takes up to 5 business days after approval."* Note what did not happen: no mid-sentence cut, no orphan paragraph, and the `## Processing` heading survived as payload rather than vanishing into a character window.

**Hash.** `content_sha256` is computed over the exact chunk text — a stable fingerprint, call it `a1b2…f9` for chunk 0. Any change to any character changes the fingerprint; identical text hashes identically forever.

**Identify.** `point_id = uuid5(namespace, "refund-policy.md" + 0 + "a1b2…f9")` — the same UUID on every run, on every machine, with no coordination.

**Upsert.** The point that lands in Qdrant, on the fake path, looks like this:

```json
{
  "id": "7c9e1d2a-…-deterministic-uuid5",
  "vector": { "dense": [0.0213, -0.1170, 0.0842, "… 32 floats fake / 1536 openai …"] },
  "payload": {
    "chunk_id": "refund-policy.md#0",
    "text": "Customers may request a refund within 30 days of purchase. Digital goods are refundable within 14 days of purchase.",
    "source_path": "refund-policy.md",
    "title": "Refund Policy",
    "heading": "Refund Policy",
    "chunk_index": 0,
    "content_sha256": "a1b2…f9",
    "doc_id": "refund-policy.md",
    "token_count_est": 22,
    "ingest_run_id": "2026-08-11T00:42Z-fake",
    "embedded_model": "fake-32"
  }
}
```

Read the payload as a set of answers to future questions. `text`: what do I show the model? `source_path`, `title`, `heading`: what do I cite? `content_sha256`, `doc_id`: is this point current? `ingest_run_id`: which run wrote it? `embedded_model`: which model's geometry does this vector live in?

**Re-ingest.** Now run the four scenarios from §1.5 against this document. Unchanged: same hash, same ID, identical overwrite — zero new embeddings under hash-gating. Edit "30 days" to "45 days": chunk 0's hash changes, a new point is written, chunk 1 is untouched — and the old chunk-0 point, still saying thirty days, *lingers in the collection as an orphan*, retrievable and citable and wrong. Delete the file: both points become orphans, because pure upsert never deletes. Change the chunker: a full orphan storm, and the correct tool is `--recreate-collection`. The orphan in the second scenario is not hypothetical; a week later retrieval can still surface the stale policy, and the interim discipline — recreate after corpus edits, purge pass on the roadmap — belongs in the README in plain language.

## 1.12 Anti-patterns, or how to read tutorial code

The following table is the chapter in negative. Each row is a real pattern found in real tutorials, the portfolio-grade counterpart, the precise damage, and — most usefully — the cheap experiment that exposes it.

| # | Tutorial-grade | Portfolio-grade (M1) | What the shortcut breaks | How you detect it |
|---|---|---|---|---|
| 1 | One giant chunk per file | Structure-aware chunks with heading context | Embeddings average everything; precise retrieval impossible; document-level citations at best | 9 docs → 9 chunks is a smell |
| 2 | Random UUID per point per run | `uuid5(source_path, chunk_index, content_sha256)` | Second run duplicates the collection; idempotency defined away | Run ingest twice; compare point counts |
| 3 | Embed everything on every run | Hash-gated embedding; skip unchanged | O(corpus) API cost per run; no incremental story | Count embedding calls across two identical runs |
| 4 | Vectors only, no payload | Full payload: text, paths, heading, hashes, run ID, model | No citations, no debugging, no GC, no evals, no model migration | Ask the store "which file is this point from?" |
| 5 | README claims hybrid; only dense exists | Honest README: dense live, hybrid roadmap | Credibility — a reviewer opens `ensure_collection` in thirty seconds | Read the schema, not the README |
| 6 | Tests only against live API and live DB | Fake-embedder offline suite; Qdrant behind an env flag | CI needs secrets, flakes, costs — so nobody runs it | Run the suite with no env vars and no network |
| 7 | Absolute or unnormalized paths | Corpus-relative, normalized `source_path` | Duplicate IDs across machines; golden comparisons zero out | Ingest the same file from two working directories |
| 8 | Silent orphan accumulation | Named debt, purge plan, recreate flag | Stale chunks answer after the source changed | Edit one sentence, re-ingest, count points |
| 9 | Chunk size hardcoded in a function body | Chunk params in `configs/default.yaml` | Tuning requires code edits; no experiment tracking | Grep for the number |
| 10 | Undefined failure behavior | Fail/partial policy documented in the runbook | Half-written collections mistaken for complete ones | Kill a run at 50% and ask what state the store is in |

## Chapter summary

Ingest is the stage where retrieval quality, citation ability, eval validity, and recurring cost are all decided, and it decides them through mechanisms, not intentions. Documents become chunks — the only granularity retrieval ever sees — through structure-aware splitting that respects headings and sentences. Chunks become points with deterministic, content-addressed identities, which is what makes re-ingestion a no-op rather than a duplication. Points carry payloads written for consumers that do not exist yet, because ingest is the only stage that ever sees the original structure. The store is a derived artifact, rebuildable from corpus plus code. And the debts are named: orphans from edits and deletions await the purge pass, with `--recreate-collection` as the honest interim tool. Hold those ideas and the exercises below are answerable from memory — which is exactly how they should be answered.

## Exercises

Answer in writing, in your own words. Reasoning beats terminology; a correct mechanism described plainly outranks a buzzword salad. The probing dimension of each exercise is noted so you can calibrate depth. Model answers and grading notes are in `class01solution.md` — open it only after your answers exist on paper.

**Exercise 1.1** *(idempotency mechanics)* — Walk through what happens, step by step, when `python -m production_rag.ingest` runs twice in a row on an unchanged corpus. Cover point IDs, which payload fields change and which do not, embedding calls on both the fake and OpenAI paths, and the final collection state.

**Exercise 1.2** *(payload forensics)* — The payload carries both `content_sha256` and `ingest_run_id`. What distinct question does each field answer, and why is neither a substitute for the other?

**Exercise 1.3** *(schema foresight)* — The named vector is called `dense` although no sparse vector exists. What concrete M2 event is this preparing for, and what would M2 have to do if M1 had used an unnamed single vector instead?

**Exercise 1.4** *(incremental ingest at scale)* — The corpus grows from nine documents to forty thousand, re-ingested nightly. Design the incremental strategy: what do you hash, what do you skip, how do you detect *deleted* documents, and how do orphans get collected? Name two new failure modes your own design introduces.

**Exercise 1.5** *(chunk-size trade-off)* — Argue ~200-token chunks versus ~800-token chunks for this specific corpus: markdown docs on RAG topics, dense-only retrieval, a citation requirement, generation coming later. Which downstream stage pays for each choice, and what evidence would settle it?

**Exercise 1.6** *(the fake embedder under attack)* — A teammate proposes deleting the fake embedder in favor of OpenAI with recorded-response fixtures. Give two reasons the deterministic fake is the better design, and one legitimate argument for your teammate's position.

**Exercise 1.7** *(production failure: path drift)* — A refactor moves `data/raw/sample/` to `data/raw/corpus/`. Re-ingest runs green. Evals now report recall ≈ 0 on every golden question. Explain the full causal chain — including why no exception was ever raised — and name the two cheapest fixes.

**Exercise 1.8** *(production failure: the stale orphan)* — Support reports the assistant cites a thirty-day refund window even though `refund-policy.md` has said forty-five days for a week and ingest runs nightly. Using only M1 mechanisms: explain how this happens, describe the one Qdrant query you would run to confirm it, and give the minimal correct fix.

**Exercise 1.9** *(inspection, no code)* — The path-consistency audit. Open `data/eval/golden.jsonl`, pick three questions, and verify by hand that each `expected_source_paths` entry matches, character for character, the relative `source_path` the loader would assign. Then open one of those documents and chunk it mentally: where would a heading-aware splitter cut, and which heading would each chunk carry? Finally, dry-run `--recreate-collection` in your head: what happens to existing points, what does a full re-embed cost on the OpenAI path, and when is recreate the right tool versus a symptom of avoiding the purge pass?

## Further reading

Within the repository, read `docs/data-model.md` (the payload contract stated by the project itself), `docs/architecture.md` (where ingest sits in the system), `docs/runbook.md` (the operational section: flags, failure modes, recreate policy), and `docs/quality-bar.md` (what portfolio-grade means here). Outside it: Pinecone's *Chunking Strategies for LLM Applications* (pinecone.io/learn/chunking-strategies) surveys the size-and-boundary trade-offs of §1.4 — read it critically and note which claims rest on measurement versus convention; and the Qdrant documentation's sections on payload and named vectors (qdrant.tech/documentation) are the authoritative reference for everything M2 will build on the `dense` slot.

## Where we go next

Chapter 2 takes the `dense` vector seriously as a mathematical object: what cosine distance in 1536 dimensions actually measures; why two chunks can be geometric neighbors and factual opposites — the thirty-versus-forty-five-days problem revisited as geometry; how to sanity-check an embedding space with nearest-neighbor inspection; and why the fake embedder's thirty-two dimensions prove plumbing and say nothing about semantics. After that, Chapter 3 opens Qdrant operations: `ensure_collection` semantics, distance metrics, payload indexing, and why filtering on `source_path` is a query-time superpower that this chapter's payload-first design already paid for. Several exercises above — 1.4, 1.7, 1.8 — are where those chapters actually begin.

---

## Appendix A — Glossary

- **Point** — a Qdrant record: ID + named vector(s) + payload.
- **Payload** — metadata stored alongside a vector; filterable, retrievable, not embedded.
- **Named vector** — one of several vector slots on a single point (M1: `dense` only; M2 adds sparse).
- **Idempotent upsert** — an upsert keyed on a deterministic ID such that re-running it on unchanged input is a no-op.
- **Orphan point** — a point whose content no longer exists in the corpus but that was never deleted from the store.
- **Content-addressing** — deriving identity from content (hash) rather than from sequence or randomness.
- **Golden set** — curated questions with expected sources; the seed of all later retrieval evals.
- **Hash-gating** — skipping work (embedding, upsert) for chunks whose content hash is unchanged.
- **Protocol field** — a payload field whose format is a contract (identity inputs, eval comparisons); changes are breaking changes.

## Appendix B — Self-check before the exercises

- I can reproduce the uuid5 formula from memory and say what each input contributes.
- I can name the four re-ingest scenarios and the collection state after each.
- I can name every payload field and the future consumer it serves.
- I can explain why `dense` is named despite sparse not existing — in one sentence.
- I can explain the fake embedder's value without using the word "mock."
- I know what `--recreate-collection` is *for* and what debt it papers over.

## Appendix C — Interview drills

Sixty-second answers, to have loaded before any interview where this project comes up. Say them out loud once.

**"Walk me through your ingest."** — Four stages: load, structure-aware chunk, content-hashed deterministic IDs, embed behind an interface, idempotent upsert. The collection is a derived artifact — corpus plus code rebuilds it.

**"How do you handle updates?"** — Content hashing gives skip-unchanged; edited chunks mint new IDs. Deletes and orphans are named debt — purge pass is roadmap; today the discipline is recreate-after-structural-change, documented in the README.

**"How do you test without API costs?"** — Deterministic fake embedder, dim 32, same interface as the OpenAI path. The full pipeline runs offline in CI; Qdrant integration is opt-in via env flag.

**"Why is your chunk size what it is?"** — Defensible default in config, structure-aware splitting to protect sentence boundaries, and an eval seam — golden set plus payload paths — to tune it with data later instead of by folklore.

**"What changes at a hundred thousand documents?"** — Batching and rate-limit policy become first-class, hash-gating goes from nice-to-have to mandatory, orphan GC ships, and every run writes a manifest — counts, hashes seen, cost — so ingest is auditable without re-running it.

**"How do you know ingest worked?"** — Point counts against expectation, run ID for last-write audit, spot-check nearest neighbors, and a stated dry-run expectation: nine docs, roughly sixty-six chunks, no surprises.

## Appendix D — Things students get wrong

**"Doesn't upserting the same ID waste an API call anyway?"** — ID determinism prevents *duplicates*; hash-gating prevents *re-embedding*. Two mechanisms, two problems; conflating them is the most common wrong answer to Exercise 1.1.

**"Is the fake embedder just a mock?"** — No. A mock verifies that a call happened; the fake is a deterministic *implementation* of the same interface whose outputs flow through the entire pipeline and can be asserted on. Mocks test interactions; fakes enable end-to-end plumbing tests.

**"Why not store documents instead of chunks?"** — You never retrieve documents. Storing documents and slicing at query time moves chunking into the latency-critical path and out of the tested path.

**"Is `--recreate-collection` an admission of failure?"** — No; it is the correct tool for structural changes — chunker, embedder, schema. It becomes a smell only when it papers over routine edits that an incremental pipeline with GC should absorb, which is exactly the M2+ work.

**"Why Cosine and not Dot or Euclid?"** — Cosine normalizes away chunk length, which you want when chunks vary in size but not in importance. Chapter 2 gives the full treatment; for now, it is the conventional default for text embeddings and the collection declares it explicitly.

---

*End of Chapter 1 (Lesson L2). Answers to the exercises earn you corrections — and Chapter 2.*
