---
title: No GPU No Problem; How to run CPU-only inference
description: Run embeddings, chat, and responses behind one HTTPS endpoint on a single Docker host, with no GPU, CUDA, or Vulkan and no change to your OpenAI client.
date: 2026-12-23
draft: false
cover: /images/uploads/how-to-run-cpu-only-inference.png
coverAlt: Dark isometric technical illustration of a compact CPU server routing requests through a glowing cyan gateway into an embedding-vector lattice and a chat-and-browser window, with an amber-lit CPU chip and an empty GPU slot on a navy blueprint grid.
tags:
  - field-notes
  - ai-engineering
  - self-hosting
  - docker
  - cpu-inference
---

Most conversations about self-hosted inference start with a GPU budget. For training and high-throughput generation, that is the right place to start. For a surprising share of production AI, it is the wrong first question. Indexing a document set, serving a semantic search endpoint, testing a [retrieval pipeline](https://docs.jampuk.com/ai-integrations/rag-pipeline-design/), or running low-concurrency chat for an internal tool does not always need a dedicated accelerator. It needs an API that stays up, an embedding model that fits in RAM, and a deployment small enough to operate.

[cpu-only-inference](https://github.com/jampuk/cpu-only-inference) packages that case into a single Docker Compose stack. It runs two OpenAI-compatible inference services behind one HTTPS hostname, with [TLS](https://docs.jampuk.com/devops-engineering/web-server-hardening/), authentication, and path-based routing handled by Caddy. There is no GPU requirement, no CUDA or Vulkan dependency, and no device mapping to maintain.

That does not turn a CPU server into a GPU server. Token throughput and time to first token will be slower, and the model choices are constrained by RAM and CPU. CPU-only is not a problem when the workload fits. The rest of this note is about making the workload fit, and operating the stack without leaving the front door open.

## What the stack actually runs

Three containers make up the system:

| Service | Internal address | Role |
| --- | --- | --- |
| `caddy` | publishes 80, 443; admin API 2019 | TLS, API-key and Basic authentication, path routing |
| `infinity` | `infinity:8080` | Embeddings, using the checkpoint selected by `EMBEDDING_MODEL` |
| `magnitude` | `magnitude:10100` | Chat, responses, model listing, and the browser app; state in `/data` |

The request path is deliberately small:

```mermaid
flowchart LR
    C["Clients"] -->|"HTTPS :443"| Y["Caddy - TLS, auth, routing"]
    Y -->|"/v1/embeddings"| I["Infinity :8080 - embeddings"]
    Y -->|"/v1/* and app paths"| M["Magnitude :10100 - chat, responses, models, app"]
    M --> D[("magnitude_data volume")]
```

Caddy is the only service that needs a public interface. It sends `/v1/embeddings` to Infinity unchanged, and sends `/v1` and the rest of `/v1/*` to Magnitude after rewriting the prefix to `/inference/v1`. The browser app's pages, assets, sign-in routes, RPC calls, health check, and same-origin inference calls also go to Magnitude. The rewrite is a path-prefix match, not a substring replacement, so paths that merely contain `v1` are left alone.

The Compose definition intentionally contains no `deploy.resources.reservations.devices`, no NVIDIA configuration, no GPU device mappings or driver capabilities, and no Vulkan or CUDA mounts. CPU inference is the only supported mode. Memory is unconstrained by default (`MAGNITUDE_MEM_LIMIT=0`); a limit such as `8g` should be set only after checking the selected model's requirements.

Infinity is never published on a host port. Magnitude's host port is published in every mode so the browser app can be reached directly, but it binds to `127.0.0.1` by default.

## Before you start

The installer targets a [Linux host](https://docs.jampuk.com/devops-engineering/server-provisioning-checklist/), specifically Ubuntu, with:

- [Docker Engine and Docker Compose v2](https://docs.jampuk.com/devops-engineering/docker-foundations/).
- A DNS name pointing at the host, plus reachable ports 80 and 443 for ACME certificate issuance, if you use a public HTTPS exposure mode.
- An embedding model choice. `EMBEDDING_MODEL` is required and has no default.
- Optionally, a completion model for Magnitude. The stack can start without one.

No domain yet? Use the `internal` exposure mode described below. It skips Caddy and TLS entirely and exposes the stack on a host port.

## Quick start: one command, one base URL

```bash
git clone https://github.com/jampuk/cpu-only-inference.git
cd cpu-only-inference
bash scripts/install.sh
```

In an interactive terminal, the installer asks for the public hostname, ACME email, wildcard redirect URL, embedding model, and optional completion model. It generates any missing API keys, writes `.env` with mode `0600`, validates the configuration, pulls images, and starts the stack.

The **Endpoint API Key** (`CADDY_INBOUND_KEY`) is printed once at the end of an interactive run. Save it. Point any OpenAI-compatible client at:

```text
OpenAI base URL: https://<PUBLIC_HOSTNAME>/v1
API key:         <CADDY_INBOUND_KEY>
```

No domain? Start with:

```bash
bash scripts/install.sh --expose internal
```

Then reach the Magnitude browser app on the host port, loopback-only by default, using an SSH tunnel.

## Pick the exposure mode before the network design

`EXPOSURE_MODE` decides what the public hostname serves.

| Mode | Installer flag | `https://PUBLIC_HOSTNAME` serves | Domain and TLS |
| --- | --- | --- | --- |
| `public` (default) | none | Browser app and inference API | Required |
| `openapi` | `--expose openapi` | Inference API only: `/v1/*`, embeddings | Required |
| `internal` | `--expose internal` | Nothing; host port only | Not required |

In `public` mode, the domain serves both the browser app and the API, and the direct host port is an additional path to both.

In `openapi` mode, Caddy still terminates TLS and enforces the Endpoint API Key, but only the API is routed. Unmatched paths return `404`. Non-API paths still require the key, so they return `403` without it. The browser app is available only on the direct host port.

In `internal` mode, the installer starts only Magnitude and Infinity, skips ACME and Caddy validation, and stops any leftover Caddy container. `PUBLIC_HOSTNAME`, `ACME_EMAIL`, and `WILDCARD_REDIRECT_URL` are not required. The public API is not externally reachable.

The direct port is published in all three modes as `MAGNITUDE_BIND_ADDRESS:MAGNITUDE_HOST_PORT`, defaulting to `127.0.0.1:10100`. For a LAN-reachable internal deployment:

```bash
bash scripts/install.sh --expose internal \
  --magnitude-bind 192.168.1.20 --magnitude-port 10100
```

That direct connection is plain HTTP. Keep the loopback default and tunnel through SSH, or bind to a trusted internal address and restrict it with a firewall:

```bash
ssh -N -L 10100:127.0.0.1:10100 user@server
# Then open http://127.0.0.1:10100/ and sign in with MAGNITUDE_NETWORK_KEY
```

The app requires the network key even through the tunnel, because requests arriving through the published port are treated as coming from another device.

## Two keys, one public endpoint

There are two secrets, and public clients only need one of them.

**The Endpoint API Key (`CADDY_INBOUND_KEY`)** is the public client key. API requests carry it as a Bearer token:

```http
Authorization: Bearer <CADDY_INBOUND_KEY>
```

**The Magnitude network key (`MAGNITUDE_NETWORK_KEY`)** is the backend credential Magnitude expects. Clients never need to know it. On the Magnitude routes under `/v1`, Caddy injects it as the upstream `Authorization` header and removes any client-supplied `X-Api-Key` header so a caller cannot override the backend credential. The key is also used for service-to-service calls and for direct browser-app sign-in.

The browser app on the public domain has two gates. First, Caddy prompts for HTTP Basic authentication using the username `apikey` and the Endpoint API Key as the password. Then Magnitude asks for its own sign-in with `MAGNITUDE_NETWORK_KEY`. The default `CADDY_AUTH_EXEMPT_PATHS` covers the app shell, its assets, `/auth`, `/rpc`, `/inference`, and `/health`; those paths skip the Bearer check but are still gated by Basic auth, and Magnitude still enforces its own session and network-key checks.

One derived value causes most of the avoidable confusion: `CADDY_BASIC_AUTH_TOKEN` is computed as `base64("apikey:<CADDY_INBOUND_KEY>")`. It is secret-equivalent to the Endpoint API Key. If you hand-edit `CADDY_INBOUND_KEY` in `.env` without re-running the installer or update script, the Basic token goes stale and the browser app starts returning `401`. Re-run `bash scripts/install.sh` or use `bash scripts/update.sh`.

Treat `.env` and its timestamped backups as secret material. `.env` holds both keys, the derived Basic token, and any extra secrets you configured. Keep it out of version control, SFTP sync, tickets, and logs, and keep its permissions at `0600`. Do not pass secrets on the command line; let the installer generate them or supply them through a protected environment or file. If a key has ever been exposed, rotate it, update clients, and verify the old key is rejected.

`Caddyfile` contains no secret, and Basic auth is only safe over HTTPS, which is how the public domain is served. The Caddy admin listener and host port `2019`, when published, must not be exposed to untrusted networks.

`openapi` mode has no browser-app surface on the domain, so the Basic prompt does not apply. Every routed public path is API traffic protected by the Bearer token.

## Models decide whether CPU-only works

The stack removes the GPU requirement. It does not make model choice irrelevant. Two variables matter:

- **`EMBEDDING_MODEL`** selects the Hugging Face model id that Infinity loads. It is required and has no default. The installer passes it to Infinity as the model id.
- **`COMPLETION_MODEL`** records the Magnitude completion model choice. Recording it does not download it. `--pull-model ID` sets both `COMPLETION_MODEL=ID` and `PULL_MODEL=1`, and downloads the model.

For embeddings, `EMBEDDING_MODEL` chooses the weights. `INFINITY_SERVED_MODEL_NAME`, which defaults to `text-embedding-3-small`, is only the API-facing alias that clients send. Client code should normally use the alias, not the Hugging Face id.

Infinity does not enforce a fixed allowlist, so choose a checkpoint that matches your Infinity image, backend, and hardware. The upstream-validated examples include small BERT-family models such as `BAAI/bge-base-en-v1.5`, `sentence-transformers/all-MiniLM-L6-v2`, `BAAI/bge-m3` (dense embeddings only), `mixedbread-ai/mxbai-embed-large-v1`, and `WhereIsAI/UAE-Large-V1`. Larger decoder-based checkpoints such as `Alibaba-NLP/gte-Qwen2-1.5B-instruct`, `Salesforce/SFR-Embedding-2_R`, and `Alibaba-NLP/gte-Qwen2-7B-instruct` can also run on CPU, but they need substantially more RAM and time. Those are examples, not recommendations or an exhaustive list. Most Sentence Transformers models are supported; ONNX checkpoints such as `Xenova/*` generally need `INFINITY_ENGINE=optimum`, and some BERT checkpoints work with `INFINITY_ENGINE=ctranslate2`. The default engine is `torch`.

Checkpoint-specific details matter more than the model name:

- **Query and document formatting.** Models such as e5, BGE, and instruct variants often expect `query:` and `passage:` prefixes or instruction text. Apply those in the client; the served alias does not add them.
- **Backend, dtype, pooling, and revision.** Some checkpoints require `INFINITY_TRUST_REMOTE_CODE=true`, a specific `INFINITY_REVISION`, pooling method, or dtype. Wrong settings can silently change embedding quality.
- **Memory and speed.** CPU throughput and RAM use vary by orders of magnitude. Decoder-based checkpoints are much slower than small BERT-family models.
- **Reindexing.** Output dimensions and similarity behavior differ between models. Changing `EMBEDDING_MODEL` invalidates vectors built with the previous model; re-embed and reindex the [vector store](https://docs.jampuk.com/ai-integrations/vector-store-options/).

For the completion model, Magnitude reads its downloaded-model registry from the `magnitude_data` volume, not from a `COMPLETION_MODEL` container environment variable. In an interactive install, Magnitude starts first and the installer can offer recommendations for the machine from `magnitude models recommend`. The completion choice is not downloaded unless you ask for it. One concrete example:

```bash
bash scripts/install.sh \
  --public-hostname inference.example.com \
  --acme-email ops@example.com \
  --wildcard-redirect-url 'https://example.com/' \
  --embedding-model BAAI/bge-base-en-v1.5 \
  --pull-model LiquidAI/LFM2.5-1.2B-Instruct-GGUF:Q8_0
```

Confirm what is registered and what the API serves:

```bash
docker compose exec magnitude magnitude models list
curl -sS https://inference.example.com/v1/models \
  -H "Authorization: Bearer $CADDY_INBOUND_KEY"
```

Downloaded models live in the `magnitude_data` volume and survive container restarts and recreations. Do not run `docker compose down -v` unless you intend to delete the downloaded models and all Magnitude state.

## The Magnitude Web App UI

The [Magnitude documentation](https://docs.magnitude.dev/introduction) describes Magnitude as an open source inference engine that can spread a model across GPU, RAM, and SSD on hardware you already own. In this repository, the same web UI is served by the `magnitude` container, but the GPU path is deliberately disabled: what the UI recommends, downloads, and loads is constrained to CPU inference on the server host.

Access follows the exposure mode above. In `public` mode, open `https://<PUBLIC_HOSTNAME>/`, pass the Caddy Basic prompt, then sign in to Magnitude with `MAGNITUDE_NETWORK_KEY`. In `openapi` and `internal` modes, the app is not on the public domain, so use the direct host port (loopback by default, through an SSH tunnel) and sign in with the network key. Models downloaded in the UI are stored in the container's `magnitude_data` volume, so they persist across restarts and recreations. The desktop-app paths and settings in the upstream docs do not map one-to-one onto this container deployment.

### Magnitude Picks and quant comparison

On first use, Magnitude measures the machine and shows up to three recommendations under **Magnitude Picks**. Each card shows the model and quant, an estimated generation speed, a `Fits in RAM` or equivalent fit verdict with the download size, and a drafter badge such as `DFlash` or `DFlash 2` where speculative decoding applies. Treat the speed as a planning estimate, not a promise: the [Models guide](https://docs.magnitude.dev/models) notes that the estimates are for a long agent conversation, not a benchmark of your task.

In the screenshot, all three picks estimate `<1 tok/s`: Liquid LFM3 1.7B at 1.05 GB, Qwen4 35B-A3B at 36.8 GB, and Nemotron 3.5 Bolt E4B at 7.91 GB. Those numbers are machine-specific, but the trade-off is the point. On a CPU host, the smallest fitting quant may still be slow, and the largest model may fit only because part of it stays in an SSD lookup table.

![Magnitude Picks cards for Liquid LFM3 1.7B, Qwen4 35B-A3B, and Nemotron 3.5 Bolt E4B above a Qwen4 quant comparison panel showing fit, context, RAM and SSD placement, the DFlash 2 drafter, and a 36.8 GB download button](/images/uploads/magnitude-picks-quant-panel.png)

Selecting a pick opens the quant comparison. The panel marks the quant Magnitude chose as **Best**, shows the context window per quant, and grays out quants that do not fit. In the Qwen4 35B-A3B example, the 2-bit IQ2_S quant at 36.8 GB is marked Best with 384K context, the 3-bit quant needs 39 GB with 256K context, and the 4-bit (44.8 GB) and 6-bit (53.1 GB) quants are shown as not fitting. A smaller quant is faster and uses less memory; a larger quant stays closer to the original model. The `How <quant> runs on your machine` breakdown is the useful part on CPU: it shows how much is held in RAM, how much sits in an SSD lookup table (14 GB in RAM and 22.3 GB on SSD in that example), which drafter is used and its size, and the effective `Context Auto` setting. Only then does the **Download** button, labeled with the size, make sense to press.

A drafter is the small speculative-decoding model that drafts tokens ahead while the main model checks them. Recommended models come with one, and the UI surfaces it on the card instead of hiding it in settings you have to discover later.

### Supported families on Hugging Face

**Explore models** searches Hugging Face, but only across families Magnitude runs. The supported-families panel lists Qwen 3.5-4, Gemma 4, LFM 2.5 and 3, Nemotron 3 and 3.5, Muse Glimmer, Inkling 2, DeepSeek V4.1, GLM-5.3 Flash, and Amazon Ergo, and notes that any GGUF quant, finetune, or uncensored variant built on those families runs too. Clicking a family searches Hugging Face for it. A quant that does not fit the host cannot be downloaded from the results, and a gated model needs a Hugging Face sign-in and acceptance of its terms before the download proceeds.

![Supported families panel in Magnitude listing Qwen 3.5-4, Gemma 4, LFM 2.5 and 3, Nemotron 3 and 3.5, Muse Glimmer, Inkling 2, DeepSeek V4.1, GLM-5.3 Flash, and Amazon Ergo for searching Hugging Face](/images/uploads/magnitude-supported-families.png)

### When a result does not run yet

Not every search result is usable. The UI collapses unsupported hits under a count such as `4 results don't run in Magnitude yet`, each with a reason. In the screenshot, three Amazon Ergo GGUF repos fail because they use a tokenizer Magnitude does not support, and a fourth fails because Magnitude does not run dspark yet. Being built on a supported family is therefore not a guarantee that a particular repo will load: the tokenizer, quant format, and runner features still have to match. Read the reason, pick a supported variant, and do not treat a Hugging Face listing alone as proof the model will serve.

![Four Amazon Ergo results listed as not running in Magnitude yet, three because they use an unsupported tokenizer and one because Magnitude does not run dspark yet](/images/uploads/magnitude-results-that-do-not-run.png)

The practical flow is short: open the app, start from **Magnitude Picks**, open the quant panel and check fit, context, RAM versus SSD placement, and drafter, download the chosen quant, then confirm the registered id with `magnitude models list` and `GET /v1/models` before wiring it into a client.

## Use it from any OpenAI-compatible client

Embeddings, chat completions, responses, and model listing share one base URL and one key. Chat, responses, and model listing go to Magnitude; embeddings go to Infinity. The client does not need to know that.

```python
import os

from openai import OpenAI

client = OpenAI(
    base_url="https://inference.example.com/v1",
    api_key=os.environ["CADDY_INBOUND_KEY"],
)

embedding = client.embeddings.create(
    model="text-embedding-3-small",  # API alias served by Infinity
    input="hello world",
)

chat = client.chat.completions.create(
    model="<model-id-from-/v1/models>",  # replace with an id returned by the models endpoint
    messages=[{"role": "user", "content": "Say hi in one sentence."}],
)
```

The chat model must be an exact id returned by `/v1/models`; do not assume the input string you passed to the installer is accepted verbatim. The equivalent `curl` calls look like this:

```bash
curl -sS https://inference.example.com/v1/models \
  -H "Authorization: Bearer $CADDY_INBOUND_KEY"

curl -sS https://inference.example.com/v1/embeddings \
  -H "Authorization: Bearer $CADDY_INBOUND_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"text-embedding-3-small","input":"routing check"}'
```

Inside the `reverse-proxy` Docker network, other containers can call Magnitude directly at `http://magnitude:10100/inference/v1` for the OpenAI-compatible API, or at `http://magnitude:10100/inference/anthropic` for the Anthropic-style API. Those calls use `Authorization: Bearer $MAGNITUDE_NETWORK_KEY`.

## Verify the path, not just the container status

`docker compose ps` tells you a container is running. It does not tell you that TLS works, that Caddy is routing the right path to the right upstream, or that authentication is enforced. Run three checks after startup:

```bash
# Authorized: models registered by Magnitude
curl -sS https://inference.example.com/v1/models \
  -H "Authorization: Bearer $CADDY_INBOUND_KEY"

# Unauthorized: Caddy must reject the request (expect 403)
curl -sS -o /dev/null -w '%{http_code}\n' \
  https://inference.example.com/v1/models

# Embeddings: the separate Infinity upstream
curl -sS https://inference.example.com/v1/embeddings \
  -H "Authorization: Bearer $CADDY_INBOUND_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"text-embedding-3-small","input":"routing check"}'
```

After editing `.env`, rotating keys, changing the hostname, or upgrading images, run the repository's validator. It is read-only, does not source `.env`, and never prints secret values:

```bash
bash scripts/validate.sh            # check .env
bash scripts/validate.sh --strict   # treat warnings as failures
bash scripts/validate.sh --deep     # also compare installer defaults with .env.example
bash scripts/validate.sh --docker   # also run compose config and caddy validate
```

It checks the derived Basic token, that the two secrets are independent, that `MAGNITUDE_ALLOWED_HOSTS` tracks `PUBLIC_HOSTNAME`, that upstreams match their containers and ports, that published ports do not collide, that routing prefixes do not shadow each other, that the browser-app exemption set does not expose the public API, that the CPU-only contract holds, and that `Caddyfile`, `docker-compose.yml`, `scripts/install.sh`, and `.env.example` have not drifted apart. It exits `0` when consistent, `1` on errors (or warnings under `--strict`), and `2` on usage errors.

The repository is explicit about the limit of that evidence: the installer has been exercised with shell syntax checks, render-only runs, idempotence and permission tests, rendering checks, and validator fixtures, but Docker startup, image pulls, live Caddyfile adaptation, TLS issuance, Magnitude inference, and end-to-end routing still need to be verified on the target server. Run the checks above there before trusting the deployment.

## Day-two operations

### Change configuration through the scripts

`scripts/update.sh` edits an existing protected `.env` in place:

```bash
bash scripts/update.sh --show          # common values; secrets masked
bash scripts/update.sh --show-all      # every documented key; secrets masked
bash scripts/update.sh                 # interactive menu (terminal only)

bash scripts/update.sh --set EMBEDDING_MODEL=BAAI/bge-base-en-v1.5 --dry-run
bash scripts/update.sh --rotate endpoint --apply
```

Only keys documented in `.env.example` are accepted; comments, ordering, and unknown keys are preserved. Changed values are format-checked, and the candidate file is validated before the real `.env` is touched. The script writes a timestamped backup with mode `0600`, then replaces `.env` atomically with mode `0600`. Backups contain the same secrets as the original, so protect or remove them accordingly.

`CADDY_INBOUND_KEY` and `MAGNITUDE_NETWORK_KEY` cannot be changed with `--set`; use `--rotate endpoint`, `--rotate network`, or `--rotate all`, or supply a key file with `--endpoint-key-file` or `--network-key-file` (or `-` to read one line from stdin). `CADDY_BASIC_AUTH_TOKEN` is never accepted as input; it is always re-derived.

Nothing is deployed unless `--apply` or `--yes` is given, or deployment is confirmed in the interactive menu. Use `--no-apply`, `--dry-run`, `--non-interactive`, and `--no-print-secrets` for automation.

Changed environment values reach containers only after recreation:

```bash
docker compose up -d              # not docker compose restart
```

If you changed only `Caddyfile`, reload Caddy instead:

```bash
docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile
```

Check status and logs with `docker compose ps` and `docker compose logs -f caddy magnitude`.

### Upgrade without losing state

Magnitude keeps models and state in `magnitude_data:/data`, so back up that volume before upgrading across versions in case the schema changes. Caddy keeps certificates in `caddy_data`; deleting that volume triggers fresh certificate issuance. Use `docker compose pull && docker compose up -d` to upgrade.

Pin the images you deploy. The stack lets you set `CADDY_IMAGE`, `INFINITY_IMAGE`, and `MAGNITUDE_IMAGE` in `.env`, and the repository's known-gaps section is candid that the Magnitude image is configurable but currently unpinned. Before relying on it in production, set something reproducible:

```dotenv
MAGNITUDE_IMAGE=magnitudedev/magnitude:<tag>
```

Do the same for Caddy and Infinity, using tags you have tested.

## When it breaks, check these first

| Symptom | Likely cause and fix |
| --- | --- |
| `403 Valid API Key Required` | Missing or wrong `Authorization: Bearer` header; use the Endpoint API Key. |
| `502` on `/v1/*` | Magnitude is not running; check `docker compose logs magnitude`. |
| Chat works, embeddings fail | Infinity is unhealthy or still loading its model. |
| `404` on chat after `/v1/models` works | No completion model is downloaded yet; pull one with `magnitude models pull` or `--pull-model`. |
| Browser app loads, but API calls fail | `MAGNITUDE_NETWORK_KEY` is missing from the `magnitude` or `caddy` environment. |
| App prompts repeatedly or returns `401` at `/` | Wrong Basic credentials, or a stale `CADDY_BASIC_AUTH_TOKEN` after a manual key edit; re-run the installer or update script. |
| `421 Invalid Host header` on direct access | The custom hostname is missing from `MAGNITUDE_ALLOWED_HOSTS`. |
| Port `10100` is already in use | Another Magnitude instance owns the port; set `MAGNITUDE_HOST_PORT` or pass `--magnitude-port 10101`. |
| TLS errors | Caddy cannot complete ACME; check DNS and that ports 80 and 443 are reachable. |

## So, no GPU, no problem?

CPU-only inference is not a free lunch. It is a different capacity plan: slower tokens per second, slower time to first token, model size bounded by system RAM, and scale bounded by one host. For high-concurrency chat or large general-purpose models, a GPU remains the right tool.

For embeddings at modest volume, internal search and retrieval, batch jobs, [evaluation environments](https://docs.jampuk.com/ai-integrations/llm-evaluation/), and privacy-sensitive deployments that fit a small quantized model, a CPU host can be enough. It is cheaper, simpler to place inside your own network, and easier to reason about. The trade-off is real, but it is manageable when the model and the workload are chosen for the machine rather than against it.

The stack is MIT-licensed at [jampuk/cpu-only-inference](https://github.com/jampuk/cpu-only-inference). Start with `internal` mode if you want to try it without DNS or TLS, pick the embedding model before you build the vector index, and run the live checks on the target host before trusting it with production traffic.

## Guides and references

- [RAG pipeline design](https://docs.jampuk.com/ai-integrations/rag-pipeline-design/) - chunking, hybrid retrieval and grounding patterns for the pipeline around the embedding endpoint.
- [Vector store options](https://docs.jampuk.com/ai-integrations/vector-store-options/) - pgvector, Qdrant, Milvus and Chroma trade-offs, indexing choices and reindexing.
- [LLM evaluation](https://docs.jampuk.com/ai-integrations/llm-evaluation/) - offline regression suites and production telemetry for the models you serve.
- [Web server hardening](https://docs.jampuk.com/devops-engineering/web-server-hardening/) - TLS, security headers and rate limiting at the public HTTPS edge.
- [Docker foundations](https://docs.jampuk.com/devops-engineering/docker-foundations/) - container hardening, Compose security settings and deterministic image pinning.
- [Server provisioning checklist](https://docs.jampuk.com/devops-engineering/server-provisioning-checklist/) - Linux host setup, firewall boundaries and automated updates before deployment.
