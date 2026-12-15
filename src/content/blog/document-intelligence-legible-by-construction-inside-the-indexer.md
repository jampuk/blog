---
title: 'Document intelligence, legible by construction: inside the Indexer'
description: 'The stage before extraction: more than a dozen file formats normalised into one element schema, tables converted to Markdown, embeddings computed with the tenant key, and a delete-then-write path that makes re-indexing safe.'
date: 2026-11-23
draft: false
cover: /images/uploads/document-intelligence-legible-by-construction-inside-the-indexer.png
coverAlt: Dark technical illustration of a document indexing pipeline, with a file moving through a partitioner into ordered elements and vectors before landing in a vector database, and tenant-scoped keys at the edge.
tags:
  - field-notes
  - ai-engineering
  - rag
  - microservices
  - dapr
---

The model can only work with what the parser let through.

That sentence is the whole reason this service exists. A retrieval system is usually described from the model outward: the embedding model, the vector store, the prompt, the agent. But the quality ceiling is set earlier, before the first embedding. If the parser drops a table, no reranker recovers it. If the table arrives as raw HTML, the embedding is mostly tag noise. If the chunks lose their page order, the model receives fragments with no context and fills the gaps confidently.

The Indexer is the stage that decides what the model is allowed to see. It subscribes to a `file.transformed` event, acknowledges it and schedules the work, then runs the parsing, embedding and write path as a durable Dapr Workflow. When it finishes, it publishes `file.indexed`, which is the event the Extractor consumes. It also has a second, quieter pipeline for crawled web pages, because the same normalisation problem appears there in a different shape.

The [Extractor note](/document-intelligence-idempotent-by-construction-inside-the-extractor/) covered the second stage of ingestion. This is the stage before it: the service that turns a file into elements, and a page into chunks, so that extraction has something worth reasoning over.

Two of the systems are named as roles rather than products. The document backend can be Directus, Appwrite, or Supabase, and the LLM gateway can be Kong Gateway, LiteLLM, Bifrost or Mozilla's Otari - the pattern does not change, because both sit behind a port. This note uses Directus for the backend and Kong Gateway for embeddings. The vector store is a specific choice, and this note treats it as such.

## 1. Two pipelines, one contract

The Indexer has exactly one public responsibility and two execution paths. The document path is long, CPU-heavy and needs durability. The web page path is short, network-bound and can be re-run cheaply. Treating them the same would either make web indexing unnecessarily heavy or make document indexing dangerously fragile.

```mermaid
flowchart TD
    A[WebApp upload] --> B[(Directus files)]
    A --> C{Dapr Pub/Sub}
    C -->|file.uploaded| T[Transformer]
    T -->|file.transformed| C
    C -->|file.transformed| I[Indexer]

    CR[Curator crawl] -->|curator.page.crawled| C
    C -->|curator.page.crawled| I

    I -->|download binary| B
    I -->|workspace key| D[(Directus)]
    I -->|embeddings| E[Kong Gateway]
    I -->|elements| F[(Weaviate Element)]
    I -->|chunks| G[(Weaviate CrawledPage)]
    I -->|text artifact| B
    I -->|file.indexed| C
    I -->|curator.page.indexed| C
    C -->|file.indexed| X[Extractor]
```

There is no public REST API for indexing. The service exposes four HTTP endpoints, and only two of them do any work:

| Endpoint                           | Called by    | Purpose                                          |
| ---------------------------------- | ------------ | ------------------------------------------------ |
| `GET /healthz`                     | Kubernetes   | Liveness and readiness, deliberately lightweight |
| `GET /v1/health`                   | Operators    | Versioned health check                           |
| `POST /v1/events/file-transformed` | Dapr sidecar | Schedule the document indexing workflow          |
| `POST /v1/events/page-crawled`     | Dapr sidecar | Schedule a crawled page indexing task            |

The liveness probe is given a 60-second initial delay because importing the partitioning library is slow; a fast probe would restart a healthy pod before it finished starting.

The document pipeline is nine steps, plus a format check that happens before any of them run:

| Step | Action                                      | System               | Failure behaviour                                     |
| ---- | ------------------------------------------- | -------------------- | ----------------------------------------------------- |
| 0    | Check the MIME type against the allowlist   | in-process           | Publish `file.indexing_skipped`, do not schedule work |
| 1    | Fetch the workspace Kong key                | Directus             | Retry the activity                                    |
| 2    | Download the best binary for the format     | Directus files       | Retry the activity                                    |
| 3    | Partition into elements                     | partitioning library | Retry the activity                                    |
| 4    | Embed element text                          | Kong Gateway         | Retry the activity                                    |
| 5    | Delete existing elements for this document  | Weaviate             | Retry the activity                                    |
| 6    | Upsert elements with vectors                | Weaviate             | Retry the activity                                    |
| 7    | Save the concatenated text artifact         | Directus files       | Log and continue                                      |
| 8    | Update `file_metadata` with the artifact id | Directus             | Log and continue                                      |
| 9    | Publish `file.indexed`                      | Dapr Pub/Sub         | Retry the activity                                    |

The two outputs serve different read paths: the `Element` collection backs `search_documents`, and the `CrawledPage` collection backs `search_crawled_web`.

Steps 7 and 8 are non-fatal on purpose. A missing text artifact is inconvenient; a missing vector index is a failed document. The pipeline should not throw away a successful index because a secondary convenience file could not be written.

## 2. Clean Architecture, with a parser-shaped hole

The layering is the same as every other service in the platform: domain, ports, application, adapters, with the dependency rule pointing inward.

| Port                      | Adapter                       | What the adapter hides                       |
| ------------------------- | ----------------------------- | -------------------------------------------- |
| `DocumentParserPort`      | `ParserAdapter`               | PDF layout analysis, OCR, table extraction   |
| `EmbeddingClientPort`     | `KongEmbeddingAdapter`        | OpenAI SDK, batching, gateway authentication |
| `VectorRepositoryPort`    | `WeaviateRepositoryAdapter`   | Weaviate batching, filters, schema quirks    |
| `StorageClientPort`       | `DirectusStorageAdapter`      | Directus file download and upload            |
| `WorkspaceRepositoryPort` | `DirectusWorkspaceRepository` | Workspace key lookup in Directus             |
| `PubSubPort`              | `DaprPubSubClient`            | Dapr publish semantics                       |

The domain layer holds `Element`, `Document` and the event models. The application layer holds `IndexDocumentUseCase`, `IndexCrawledPageUseCase`, the workflow and the activities. The adapters are concrete and replaceable.

This matters most at the parser. The partitioning library is a heavy dependency with system-level requirements. Keeping it behind a port means the use case can be tested with a fake that returns three elements, without installing the runtime dependencies, and without a two-minute test run. It also means a future parser is a change in one adapter, not a rewrite of the pipeline.

The directory layout mirrors the rule:

```text
src/
├── domain/       # pure Pydantic models and domain events
├── ports/        # abstract interfaces the application needs
├── application/  # use cases, workflow, activities, event handlers
└── adapters/     # partitioning, Kong, Weaviate, Directus, Dapr, tracing
```

One seam is worth naming honestly. The use case needs the workspace key before it can construct the embedding adapter, so the concrete `KongEmbeddingAdapter` is imported inside `execute()` rather than injected through the constructor. That is a real bend in the dependency rule, not a stylistic one: a test that substitutes `EmbeddingClientPort` will not intercept the adapter the use case builds. The cleaner form is a factory port. The current form keeps the per-tenant credential out of the startup object graph, at the cost of one untestable seam. It is the kind of bend that deserves a comment and a focused test around the factory, not a silent assumption.

The [microservices guide](https://docs.jampuk.com/devops-engineering/microservices/) carries the same layout and dependency rule for every service in the platform.

## 3. The long job gets a workflow

Document parsing is not a request-shaped workload. A scanned 200-page PDF can spend minutes inside OCR before the first element exists. If the Dapr event handler does that work inline and returns after ninety seconds, one of three things happens: the sidecar times out and redelivers the event, the connection drops and the caller retries, or the run finishes after the sidecar has given up, so a second copy is already in flight. In every case the same document is parsed twice, embedded twice, and written twice.

The fix is not a longer timeout. It is to stop doing the work in the request.

The handler validates the event, checks the format, generates a deterministic document id, and schedules a workflow:

```python
doc_uuid_seed = hashlib.sha256(file_event.file_metadata_id.encode()).hexdigest()[:32]
document_id = (
    f"{doc_uuid_seed[:8]}-{doc_uuid_seed[8:12]}-"
    f"{doc_uuid_seed[12:16]}-{doc_uuid_seed[16:20]}-"
    f"{doc_uuid_seed[20:32]}"
)

instance_id = f"index-{file_event.file_metadata_id}"

workflow_client.schedule_new_workflow(
    workflow=indexer_workflow,
    input=workflow_input,
    instance_id=instance_id,
)
```

The workflow itself is short enough to read in one screen: one activity for the whole pipeline, and a second activity only on the error path.

```python
try:
    result = yield ctx.call_activity(index_document_activity, input=input_data)
    return {
        "status": "indexed",
        "document_id": result.get("document_id"),
        "element_count": result.get("element_count", 0),
        "indexed_at": result.get("indexed_at"),
    }
except Exception as e:
    yield ctx.call_activity(
        publish_failure_activity,
        input={
            "workspace_id": input_data.get("workspace_id", ""),
            "file_metadata_id": file_metadata_id,
            "error_message": str(e),
            "traceparent": input_data.get("traceparent", ""),
        },
    )
    return {"status": "failed", "error": str(e)}
```

Four properties follow from this shape.

**The instance id is the deduplication key.** `index-{file_metadata_id}` is deterministic, so a redelivered event schedules an instance that already exists. The handler catches the duplicate-instance error and returns `duplicate_ignored` instead of raising, because raising would make Dapr retry an event that is already being processed.

**The handler acknowledges receipt, not completion.** A `200` means "received and scheduled". The only way to know that indexing finished is to watch `file.indexed`, which is exactly what the Extractor does.

**The retry unit is the whole pipeline, and that is a deliberate trade.** Splitting download, partition, embed and upsert into separate activities would give finer retry granularity, but Dapr serialises activity inputs and outputs as JSON. The file bytes and the parsed element list would cross that boundary on every step. For a large PDF, that is a lot of copying to buy a retry that the idempotent write already makes safe. One activity keeps the expensive data in process; the delete-then-write path in section 8 makes re-running it harmless.

**A failure is a recorded outcome, not an endless workflow.** The error branch publishes `file.indexing_failed` and returns `status: failed`. The workflow stops with a result that can be queried, instead of failing in a way that invites another full run.

The format check sits outside the workflow because it is a decision, not work. An unsupported MIME type will fail deterministically, and no amount of durable retrying will change that. The handler publishes `file.indexing_skipped` with the reason and returns. Do not pay for orchestration on work you have already decided not to do.

One sharp edge is worth carrying forward from the Extractor note: the instance id is keyed on the file, not the revision. If a platform reuses `file_metadata_id` across revisions, a new event collides with the existing workflow instance and is ignored. The coarse key and the fine key have to move together if re-indexing on revision is a supported workflow.

## 4. Parsing is normalisation, not understanding

The Transformer runs before the Indexer. It converts layout-oriented documents to PDF, generates a cover thumbnail, and updates `file_metadata` with the artifact ids. The Indexer then decides which binary to download.

That decision is more interesting than it looks:

```python
if pdf_directus_file_id and transformation_applied == "converted_to_pdf":
    download_file_id = pdf_directus_file_id
else:
    download_file_id = input_data["directus_file_id"]
```

The parser itself is configured once:

```python
partition(
    file=BytesIO(file_bytes),
    metadata_filename=filename,
    content_type=mime_type,
    infer_table_structure=True,
    include_page_breaks=False,
)
```

The right input format depends on what the next parser can use: layout formats PDF is preferred for DOCX, PPTX, HTML and EPUB, while native files are better for CSV, XLSX and TXT. Tables are inferred during partitioning, and page breaks are excluded as they carry no semantic content.

The parser runs in a thread pool executor, not on the event loop. The partitioning library is synchronous and CPU-bound, and a long OCR run inside the async loop would block health checks and every other request in the worker. The executor is the simplest way to keep the service responsive while the parser does its work.

The supported set is an allowlist rather than a `try` and `except`:

| Format family | MIME examples               | What the parser yields                            |
| ------------- | --------------------------- | ------------------------------------------------- |
| PDF           | `application/pdf`           | Text elements with layout, OCR fallback for scans |
| Word          | `.docx`, legacy `.doc`      | Headings, paragraphs, tables                      |
| Excel         | `.xlsx`, legacy `.xls`, CSV | Rows and table elements                           |
| PowerPoint    | `.pptx`, legacy `.ppt`      | Slide titles, text, tables                        |
| Web and text  | HTML, Markdown, plain text  | DOM-derived or paragraph elements                 |
| Email         | `.eml`, Outlook `.msg`      | Body text plus metadata                           |
| EPUB          | `application/epub+zip`      | Chapter-level elements                            |
| Images        | PNG, JPEG, TIFF, BMP, WebP  | OCR text only                                     |

The allowlist has one job: decide before the workflow starts. An unsupported type gets a `file.indexing_skipped` event with a human-readable reason, not a stack trace after three retries. The distinction matters to the user interface: "this file type is not searchable" is a status, not an error.

## 5. The element is the unit of retrieval

The output of parsing is an `Element`. It is the smallest thing the platform retrieves, embeds and cites, and the Weaviate schema is built around it:

| Property               | Type     | Why it exists                                            |
| ---------------------- | -------- | -------------------------------------------------------- |
| `element_id`           | `uuid`   | Stable identity for the object                           |
| `parent_id`            | `uuid`   | Reconstructs the document hierarchy                      |
| `type`                 | `text`   | `Title`, `NarrativeText`, `Table`, `ListItem`, and so on |
| `text`                 | `text`   | The content that gets embedded                           |
| `coordinates`          | `text`   | JSON-serialised bounding box on the page                 |
| `layout_width`         | `number` | Page width for coordinate interpretation                 |
| `layout_height`        | `number` | Page height for coordinate interpretation                |
| `page_number`          | `int`    | Source page, 1-indexed                                   |
| `element_order_number` | `int`    | Sequential order within the document                     |
| `category_depth`       | `int`    | Depth in the document hierarchy                          |
| `document_id`          | `uuid`   | Grouping key for all elements of one file                |
| `workspace_id`         | `text`   | Tenant scope for every query                             |

Two of those types are not what the schema diagram first suggests, and both are worth knowing.

`workspace_id` is text, not UUID. Directus issues opaque workspace ids that may not conform to RFC-4122, so the domain model coerces them to strings for Weaviate. Schemas valid against generated UUIDs will fail on real tenant ids.

`coordinates` is JSON text, not a nested object. The parser returns a list of points, and Weaviate's object type does not accept that shape cleanly. Serialising it to text keeps the data without pretending the vector store is a document database. It is decoded on read when the application needs it.

The design decision underneath the schema is that one element is one vector. There is no whole-document embedding.

It is tempting to embed the document once and call it done. It is also the wrong unit for retrieval. A 200-page report contains dozens of topics, and a single vector over all of them is an average of everything, which is close to a vector for nothing. Element-level retrieval returns the paragraph or table that actually answers the question. The parent and order fields then let the application reconstruct the section around it.

The trade-off is real. Element-level indexing produces many more objects, many more vectors and a larger index. It also makes context assembly somebody's problem: a `Table` and a `Title` are not the same size, and the parser's element boundary is not a token window. The next stage has to decide how many neighbours to pull in. That is a better problem than asking one vector to represent an entire document.

## 6. Tables are where semantics go to die

A table is the clearest case where parsing and embedding meet. Raw HTML is a poor embedding input because the tags compete with the content:

```html
<table>
  <tr>
    <th>Region</th>
    <th>Revenue</th>
    <th>Growth</th>
  </tr>
  <tr>
    <td>APAC</td>
    <td>$2.1M</td>
    <td>+12%</td>
  </tr>
  <tr>
    <td>EMEA</td>
    <td>$1.8M</td>
    <td>+8%</td>
  </tr>
</table>
```

The same table as Markdown is compact, header-preserving and readable in a prompt:

```markdown
| Region | Revenue | Growth |
| ------ | ------- | ------ |
| APAC   | $2.1M   | +12%   |
| EMEA   | $1.8M   | +8%    |
```

The parser adapter intercepts elements of type `Table`, reads the HTML representation from the element metadata, and renders it as pipe-Markdown. If the conversion fails, the raw text is kept. The Markdown string is what gets embedded and stored in `text`. The same table as Markdown is compact, header-preserving and readable in a prompt, so the model sees the column headers and row values in the same relationship a human does.

The payoff is semantic rather than cosmetic. In the HTML version, a meaningful share of the tokens are structural noise. In the Markdown version, the model sees the column headers and the row values in the same relationship a human does. The embedding of the Markdown table is closer to "APAC revenue and growth" and further from "table row cell bold".

The limits are worth stating. Merged cells, nested tables and tables that span pages are the failure cases. A table split across a page boundary arrives as two elements, and the Markdown conversion cannot rejoin them. That is a parser limitation, not an embedding one. The Extractor's significance test and per-table extraction pass are the next line of defence: a table that matters gets its own model call and its own record, rather than being summarised as part of the narrative.

## 7. Embeddings at the edge, with the tenant key

The Weaviate collection is configured with `vectorizer: "none"`. Weaviate stores vectors; it does not generate them. The Indexer computes them through Kong Gateway, the platform's LLM gateway, using the official OpenAI SDK pointed at the gateway's `/v1` endpoint. Kong's AI Proxy plugin exposes that OpenAI-compatible route, so the client is the SDK engineers already know, pointed at a different host.

The key is the part that matters operationally. There is no global `LLM_GATEWAY_KEY` in the deployment. Before embedding, the use case fetches the key for the workspace that owns the document:

```python
llm_api_key = await self.workspace_repository.get_llm_key(workspace_id)
embedding_client = KongEmbeddingAdapter(api_key=llm_api_key)

vectors = await embedding_client.embed_batch(
    texts,
    workspace_id=workspace_id,
)
```

The adapter is constructed per document, not per service. That is deliberate. A single adapter created at startup would have to choose one key, and there is no correct key to choose when the service processes every tenant's files.

In Kong terms, each workspace is a consumer and this is that consumer's key. Kong resolves the key at the edge, applies the workspace's rate limits and logs the request against it, which is why the same key can carry both the model call and the accounting for it.

Two reasons justify the extra lookup.

**Cost attribution.** Every call carries the workspace id and the feature and sub-feature names in the request body, so the gateway can attribute embedding spend to a tenant. With one global key, the platform can say how much it spent on indexing and nothing about who spent it.

**Blast radius.** A global key is a global secret. It sits in every pod and every environment, and a leak is a leak for every tenant. A workspace key is provisioned, rotated and revoked per tenant. The exposure of one is the exposure of one.

The adapter also handles the unglamorous parts of embedding a real document:

- texts are batched per request;
- each text is capped at a safety margin below the model's token limit, as a safety measure;
- empty strings become a single space, because the API rejects empty input;
- returned vectors are sorted by their original order before pairing with elements;
- a count mismatch raises, because silently dropping vectors would produce a partially embedded document.

The sync OpenAI client runs in a thread pool executor. That keeps the event loop free while the HTTP call is in flight, and it keeps `OpenAIInstrumentor` working, which is how the trace reaches Kong Gateway.

The model produces fixed-dimension vectors. Those numbers are configuration, not architecture. The architectural commitment is that embeddings are computed at the edge of the platform, under the tenant's identity, and written to the vector store with the element they belong to.

## 8. Idempotency at the write seam

Dapr Pub/Sub delivers at least once. Workflows retry activities. Deployments restart pods in the middle of a batch. The write path has to assume all of it.

Three things make re-indexing safe.

**The document id is deterministic.** It is derived from `file_metadata_id`, not generated randomly at write time. The same file metadata always produces the same grouping key, which means a retry targets the same set of elements and a downstream query can find them without a lookup table.

**The old elements are deleted before the new ones are written.**

```python
deleted_count = await self.vector_repository.delete_by_document(
    document_id=document.document_id,
    workspace_id=document.workspace_id,
)

await self.vector_repository.upsert_elements(elements)
```

The delete filter uses both `document_id` and `workspace_id`. The tenant scope is not decorative: it is the difference between replacing one document and deleting another tenant's rows if an ID ever collides.

**The workflow instance id prevents concurrent runs of the same file.** A duplicate event never reaches the write path, because the second schedule is rejected before an activity starts.

Delete-then-write is not the same as upsert-by-element-ID, and the difference is important. Element IDs can change between parses, especially when the parser's internal IDs are absent and a fresh UUID is generated. An upsert would leave behind elements from the previous parse that no longer exist in the new one. A full replacement is the correct semantics for "this document has been re-indexed".

The cost is a partial-read window. The batch write is not a single transaction. If the process dies halfway through the write, the document is temporarily incomplete. The next retry re-runs the activity, deletes whatever landed, and writes the full set again, so the eventual state is correct, but a reader during the window can see a partial document. If that window is unacceptable, the answer is a staging collection or a versioned document ID, not a larger batch. The current design chooses simplicity and eventual correctness, and it should be described that way rather than as atomic.

There is one more case to handle: a document that parses to zero elements. The pipeline publishes `file.indexed` with `element_count: 0` and skips the delete and write. That is a deliberate success-with-zero, not an oversight. The alternative is a failure that retries forever on an empty file. The warning log is the signal, and a dashboard that watches for zero-element documents is the operational control. A silent zero is still a zero; the event makes it visible.

## 9. Tracing a workflow you must not instrument

The Indexer participates in the platform-wide OpenTelemetry trace, from the inbound Dapr event to the outbound Kong Gateway call. The interesting part is not the instrumentation itself. It is where the spans are allowed to live.

The workflow orchestrator is the one place that must not create a span. Dapr Workflow replays the generator function on every activity result: when a new result arrives, the generator re-executes from the top so it can yield the next activity. A span created in the orchestrator would be created again on every replay, producing duplicate and misleading traces. The activity is the correct unit of instrumentation, because the activity runs once per attempt and has a real beginning and end.

The resulting span tree is the operational artifact:

```text
SERVER  POST /v1/events/file-transformed          [FastAPIInstrumentor]
  `-- INTERNAL  index_document_activity
        |-- INTERNAL  step.fetch_workspace_key
        |-- INTERNAL  step.download_file
        |-- INTERNAL  step.partition_document
        |-- INTERNAL  step.embed_elements
        |     `-- CLIENT  POST /v1/embeddings       [Kong Gateway]
        |-- INTERNAL  step.delete_existing_elements
        |-- INTERNAL  step.upsert_elements
        |-- INTERNAL  step.save_text_artifact
        |-- INTERNAL  step.update_file_metadata
        `-- INTERNAL  step.publish_file_indexed
  `-- INTERNAL  publish_failure_activity             [error path only]
```

Getting the tree to connect takes one non-obvious step. Dapr activities run in a thread pool outside the FastAPI event loop, and `asyncio.run()` creates a new event loop. A `contextvars`-based OpenTelemetry context does not cross that boundary by itself. The handler serialises the inbound `traceparent` into the workflow input; the activity restores it before creating its span; the span is detached in a `finally` block so it does not leak into the next activity on the same thread.

`OpenAIInstrumentor` then propagates the active context into the Kong request, so the gateway's own embedding span lands in the same trace. `HTTPXClientInstrumentor` does the same for the Directus downloads. `FastAPIInstrumentor` excludes `/healthz` and `/v1/health`, so liveness probes do not generate a span per probe per pod.

The lesson is the same one the Extractor note makes, and it is worth repeating because it is easy to get wrong in both directions: when you cross a thread boundary, carry the context explicitly. When you cross a replay boundary, do not create a span at all.

## 10. The short job gets a task

The crawler pipeline is the other half of the service, and it exists because the platform indexes public web pages as well as uploaded files. Curator crawls a URL, stores the page in its registry, and publishes `curator.page.crawled`. The Indexer partitions the HTML, embeds the chunks, writes them to the `CrawledPage` collection, saves the full text, and publishes `curator.page.indexed`.

The handler is deliberately small:

```python
if page_event.is_authenticated:
    return {"status": "skipped", "reason": "authenticated_page"}

if len(page_event.html_content) < 100 and len(page_event.text_content) < 100:
    return {"status": "skipped", "reason": "insufficient_content"}

asyncio.create_task(_index_page_background(use_case, page_event))
return {"status": "scheduled"}
```

No workflow. That is the design point, not a shortcut.

Web page chunking takes seconds, not minutes. It does not run OCR. There is no hundred-megabyte binary to carry between steps. And if the task is lost because the pod restarts, the cost is a re-crawl, not a lost document. Durability is not free; it adds state, retries and operational surface. Paying for it on work that can be cheaply re-run is how a platform becomes heavier than its workload.

The pipeline is the document pipeline with different nouns:

1. Fetch the workspace Kong key.
2. Partition `html_content` as `text/html`; fall back to `text_content` if the HTML is missing, short, or fails to parse.
3. Embed each chunk.
4. Delete existing `CrawledPage` objects for this `url_hash`.
5. Insert N chunks with `chunk_index` and `chunk_total`.
6. Save the concatenated text as `{url_hash[:16]}.txt` in Directus files.
7. Update `crawled_pages.text_file_id`.
8. Publish `curator.page.indexed`.

Two details carry more weight than they look.

**Authentication is a hard stop.** `is_authenticated=True` means the page was crawled with credentials. Indexing it platform-wide would move private content into a shared collection. The handler skips it, and the use case refuses it again if called directly. That is defence in depth at the boundary where a single missed check is a data leak.

**The full-text artifact is the cache's payload.** Curator stores a 500-character preview in its registry. On a cache hit it needs the full page text to return to the model, and a preview is not enough. Saving the concatenated chunks as a `.txt` artifact and storing its id in `crawled_pages.text_file_id` gives Curator a stable pointer to the complete text. If the upload or the database update fails, the pipeline logs and continues; the cache falls back to the preview, which is degraded but not broken.

The `CrawledPage` schema is owned by Curator. The Indexer is a write-only consumer: it does not create the collection, and it does not migrate it. That is a useful contract in a shared vector database. One service owns the schema; another writes to it through an adapter that knows the shape. The ownership rule is what keeps a schema change from becoming a guessing game across two codebases.

The trade-off is the one named above: a failure inside the background task is logged and acknowledged, not retried. If a page must be indexed reliably, it belongs in a workflow. If a re-crawl is an acceptable recovery, a task is the right amount of machinery.

## 11. Failure is an event

A pipeline that fails silently is a pipeline whose output is quietly wrong. The Indexer publishes four domain outcome events, and each one has a different job.

| Event                   | When                                                               | Who needs it                     |
| ----------------------- | ------------------------------------------------------------------ | -------------------------------- |
| `file.indexed`          | Elements are written; the text artifact is attached when available | Extractor and downstream status  |
| `file.indexing_skipped` | The MIME type is not supported                                     | Notification and status services |
| `file.indexing_failed`  | The workflow exhausted its retries                                 | Alerting and monitoring          |
| `curator.page.indexed`  | A crawled page's chunks are written                                | Curator and search               |

`file.indexed` carries the identifiers a downstream service needs to reconcile without pulling the document: `document_id`, `element_count`, `indexed_at`, and the text, PDF and thumbnail artifact ids.

The skip event is published before the workflow starts and carries the MIME type, the file type, a human-readable reason and a timestamp. Without it, an unsupported file looks like a missing result. With it, the interface can say "this file type is not searchable" instead of showing a spinner that never resolves.

The failure event is published from the workflow's error branch, after the platform's retries are exhausted. That placement matters. A transient Weaviate blip should not page anyone; it should retry. A corrupted PDF or a persistent gateway outage should produce one failure event, once, with the error message. Publishing on every attempt would turn a retry policy into an alert storm.

Validation errors are acknowledged rather than retried. A malformed payload will still be malformed on the second delivery, so the handler returns a structured `invalid_payload` response and lets the event go. Unexpected infrastructure errors are re-raised, because those are the ones a retry can fix. The page handler is more permissive: it acknowledges unexpected errors, because the work is fire-and-forget and a retry would only repeat it. The cost is that a failure before the task starts is visible only in logs, which is the price of keeping the handler simple.

Both subscriptions declare a dead-letter topic: `deadletter.indexer.file-transformed` and `deadletter.indexer.page-crawled`. A message that fails after all retries lands there for inspection and replay instead of disappearing into the broker's retry history. The dead-letter topic is not a substitute for a failure event. It is the raw payload; the event is the business signal.

## 12. What I would tell a team building this

1. **Treat the element schema as the contract, not the parser's output.** The parser is an implementation detail. The element is what retrieval, citations and downstream extraction depend on.
2. **Decide format support before you schedule work.** An allowlist plus a skip event is cheaper and clearer than a failure that retries three times.
3. **Put OCR-length work in durable orchestration, and accept coarse retry if it avoids serialising the document.** One activity with an idempotent write can be better than five activities passing bytes through JSON.
4. **Prefer the PDF for layout formats and the native file for data formats.** Conversion is a tool, not a rule.
5. **Convert tables to Markdown before embedding.** Raw HTML spends tokens on structure and teaches the vector very little about the numbers.
6. **Make the document id deterministic, then delete before you write.** Re-indexing should replace a document, not accumulate versions of it.
7. **Fetch the tenant key at the point of use.** Cost attribution and blast radius both follow from that one rule.
8. **Instrument the activity, not the orchestrator.** A span in a replayed workflow generator duplicates on every replay.
9. **Match durability to the cost of re-running.** A web page can be re-crawled; a scanned contract cannot.
10. **Save the plain text artifact.** It is the cheapest cache, the easiest debugging tool, and the thing a downstream service will ask for.

The Indexer is the part of document intelligence that never appears in the demo. The demo shows the answer. The answer is only possible because a parser preserved the table, an embedding landed on the right element, and a write path survived a retry. That is the unglamorous half, and it is the half that decides whether the system is trustworthy on the ten-thousandth file, not just the first.

If your team is building this kind of pipeline, the [document intelligence engagements](https://www.jampuk.com/agentic-grid/document-intelligence/) are where I work on it directly, alongside Jampuk's [AI integrations](https://www.jampuk.com/solutions/ai-integrations/) and [DevOps engineering](https://www.jampuk.com/solutions/devops-engineering/) practices.

## Glossary

- **Element** - A discrete, partitioned chunk of a document: a paragraph, heading, table or list item. The unit of retrieval and embedding.
- **Partition** - The act of splitting a document into elements. The service uses a strategy that tries fast text extraction first and falls back to layout analysis for scanned or image-based documents.
- **OCR** - Optical character recognition. Converts pixels of text into characters, which is why scanned PDFs and images can be indexed at all.
- **Weaviate** - The vector store holding `Element` and `CrawledPage` objects.
- **Kong Gateway** - The platform's LLM gateway. Embeddings are computed through it, under the workspace's own key.
- **Dapr Workflow** - Durable orchestration with per-activity retries and replay, used here for the document pipeline.
- **Instance id** - The deterministic identifier of a workflow instance, used here as the deduplication key.
- **`document_id`** - The deterministic UUID that groups all elements of one file in Weaviate.
- **`CrawledPage`** - The Weaviate collection for chunked public web pages, owned by Curator and written by the Indexer.
- **Text artifact** - The concatenated plain-text rendering of the indexed content, saved to Directus Storage.
- **`vectorizer: "none"`** - The Weaviate setting that says vectors are supplied by the client, not generated by the database.

## Guides and references

- [Microservices](https://docs.jampuk.com/devops-engineering/microservices/) - Clean Architecture structure, the dependency rule and the testing checklist.
- [Dapr service mesh](https://docs.jampuk.com/devops-engineering/dapr-service-mesh/) - pub/sub, resiliency and the seam between services.
- [RAG pipeline design](https://docs.jampuk.com/ai-integrations/rag-pipeline-design/) - chunking, retrieval and grounding patterns for the other half of the pipeline.
- [Model gateway](https://docs.jampuk.com/ai-integrations/model-gateway/) - the adapter pattern behind the embedding client.
- [Vector store options](https://docs.jampuk.com/ai-integrations/vector-store-options/) - where Weaviate sits among the alternatives.
- [Prompt and context engineering](https://docs.jampuk.com/ai-integrations/prompt-context-engineering/) - versioned templates, schema enforcement and context budgeting.
- [LLM evaluation](https://docs.jampuk.com/ai-integrations/llm-evaluation/) - the offline suites that check a retrieval pipeline still behaves.
