# Evaluating flyer readers across providers

**Written for Daaliyah and the design session**, under addendum §12.93 and
§12.94. **Preparation only — no paid call has been made to any new provider.**

Everything below was read from each provider's own documentation on
**6 December 2026**, not from memory. Every figure carries the page it came
from, and §7 lists what the documentation did **not** settle.

---

## 1. What was confirmed, per provider

### Google Gemini

| | |
|---|---|
| Cheapest capable | **`gemini-3.5-flash-lite`** — "Our fastest, most cost-effective 3.5 model for high-throughput execution", badged **Stable** |
| Middle | **`gemini-4-hydrogen`** |
| Most capable | **`gemini-4-carbon`** — "Our most capable reasoning model… high factual accuracy" |
| Pricing (per 1M tokens) | Flash-Lite **$0.30 in / $2.50 out**; Hydrogen **$1.50 / $7.50**; Carbon **$4.00 / $20.00** |
| Image input | charged at the **same per-token rate as text**; ~258 tokens per 768×768 tile |
| Structured output | yes — Interactions API, `response_format: { type, mime_type, schema }`, header `Api-Revision: 2026-05-20` |
| Deprecations that matter | `gemini-2.5-flash` and `gemini-2.5-pro` deprecated; `gemini-4-argon` leaves AI Studio **15 Dec 2026** |

- Models and stages: https://aistudio.google.com/docs/models
- Pricing: https://aistudio.google.com/docs/pricing
- Structured output: https://aistudio.google.com/docs/structured-output
- Image token rules: https://aistudio.google.com/docs/image-understanding

**Data retention and training — and this one changes the design.**

| | Unpaid tier | Paid tier (billing account attached) |
|---|---|---|
| Used to train / improve Google products | **YES.** Terms: Google "uses the content you submit to the Services and any generated responses to provide, improve, and develop" Google products and ML | **No.** "Google doesn't use your prompts … or responses to improve our products" |
| Human review | **YES.** "human reviewers may read, annotate, and process your API input and output" | not stated for prompts; logs kept only for policy enforcement |
| Personal data | Terms say outright: **"Do not submit sensitive, confidential, or personal information to the Unpaid Services"** | governed by Google's data-processing addendum |
| Retention | not stated | "a limited period of time"; AI Studio logs default **55 days**, settable to 7/14/28/55 |

- Terms (effective 23 March 2026): https://aistudio.google.com/docs/terms
- Logging policy: https://aistudio.google.com/docs/logs-policy
- Vertex AI governance: https://docs.cloud.google.com/vertex-ai/generative-ai/docs/data-governance

> **A flyer carries a promoter's name, telephone number and address.** Google's
> own terms say not to send personal information to the unpaid tier, and say
> that tier trains on what it receives. **Daali therefore refuses to call
> Gemini at all unless the account is confirmed as paid** —
> `DAALI_GEMINI_PAID_TIER=yes`, set only once the project has an active
> billing account. There is no opt-out on the unpaid tier; a billing account
> is the opt-out.

### OpenAI

| | |
|---|---|
| Cheapest capable | **`gpt-6-luna`** — "Our most efficient model for focused, high-volume tasks" |
| Middle | **`gpt-6.1-terra`** ("visual reasoning"), **`gpt-6.2-sol`** |
| Most capable | **`gpt-6.2-astra`** |
| Pricing (per 1M tokens) | Luna **$0.10 / $0.50**; Terra **$1 / $5**; Sol **$2 / $10**; Astra **$8 / $40** |
| Image input | 32×32-pixel patches × a model multiplier, billed as input tokens. `detail: "original"` is **recommended for OCR** |
| Structured output | yes — Responses API, `text.format` with `type: "json_schema"`, `strict: true` |
| Current surface | Responses. "While Chat Completions remains supported, Responses is recommended for all new projects" |
| Deprecations that matter | **`gpt-5`, `gpt-5-mini`, `gpt-5-nano` retire 11 Dec 2026** — five days from now; `gpt-4o` family 14 Jan 2027. None of the GPT-6 ids above is deprecated |

- Models: https://developers.openai.com/api/docs/models
- Pricing: https://developers.openai.com/api/docs/pricing
- Image tokens: https://developers.openai.com/api/docs/guides/images-vision
- Structured outputs: https://developers.openai.com/api/docs/guides/structured-outputs
- Deprecations: https://developers.openai.com/api/docs/deprecations

**Data retention and training.**

- **Not used for training by default.** "data sent to the OpenAI API is not used
  to train or improve OpenAI models (unless you explicitly opt in)".
- **Abuse-monitoring logs: up to 30 days** by default.
- **Responses are stored by default** — the Responses API keeps application
  state for 30 days unless `store` is false. **Daali sends `store: false`.**
- **Zero data retention is not self-serve**: "subject to prior approval by
  OpenAI and acceptance of additional requirements", through sales.
- **Images are scanned for CSAM**, and a flagged image "will be retained for
  manual review" even under zero data retention. True of any image provider,
  worth knowing.

- https://developers.openai.com/api/docs/guides/your-data
- https://openai.com/policies/api-data-usage-policies (updated 8 January 2026)

### Mistral

| | |
|---|---|
| OCR | **`mistral-ocr-4-1`** (alias `mistral-ocr-latest`), status **GA**. `POST /v1/ocr`. Accepts PNG and JPEG as well as PDF; returns per-page markdown, bounding boxes, tables |
| Vision chat | **`ministral-14b-2512`**, **`mistral-large-4-0`** |
| Pricing | OCR 4.1 **$4 per 1,000 pages** ($5 per 1,000 *annotated* pages); Ministral 3 14B **$0.20 / $0.20** per 1M tokens; Large 4 **$0.70 / $2.10** |
| Image input | same per-token rate as text; max 1540×1540, larger images downscaled; ≈ (w×h)/784 tokens |
| Structured output | yes — `response_format: { type: "json_schema", json_schema: { schema, strict } }`. "All currently available models except for codestral-mamba are supported" |
| Retired, do not use | `pixtral-12b`, `pixtral-large`, `mistral-ocr-4-0`, `mistral-ocr-2505`, `mistral-ocr-2503` |

- OCR: https://docs.mistral.ai/capabilities/document_ai/basic_ocr
- Models and deprecations: https://docs.mistral.ai/models/
- Pricing: https://docs.mistral.ai/inference/pricing
- Vision: https://docs.mistral.ai/inference/conversations/vision
- Structured output: https://docs.mistral.ai/inference/conversations/structured-output/custom

**Data retention and training — the least settled of the three.**

- Commercial Terms §4.2: "Mistral AI will not use Customer Data or Outputs to
  train its artificial intelligence models **except** … when you (i) opted-in
  to training on a Mistral AI Product set to opt-out by default or (ii) **have
  not opted-out of training on a Mistral AI Product set to opt-in by
  default**."
- So **whether training happens depends on which product you are on and what
  its default is**, and the documentation does not say what La Plateforme's
  default is.
- §4.3: Labs and Preview models **do** train on your data, and "the opt-out
  preferences you selected for other Mistral AI Products (including through
  zero data retention) does not apply" to them.
- **No opt-out mechanism could be found** on any official page — no console
  setting, form or address.
- The privacy policy page returned a navigation stub on two attempts, so its
  retention language is unverified.

- https://legal.mistral.ai/terms/commercial-terms-of-service (effective 25 Sept 2026)
- https://legal.mistral.ai/terms/data-processing-addendum (effective 27 July 2026)

> **This is the one provider where the data question is open.** Before any
> flyer is sent to Mistral, the account's training setting and retention terms
> should be confirmed with Mistral directly. Flagged in §8.

---

## 2. The adapters

All four sit behind the **same `FlyerReader` interface** the stand-in and
Anthropic already use, so §12.93's requirement — "Daali should remain
provider-independent so we can switch AI models without rebuilding the Events
module" — is structural. The upload route, the limits, the merge, every screen
and every recovery path are untouched by adding a provider.

| Provider | Adapter | Surface |
|---|---|---|
| Anthropic | `ClaudeFlyerReader` | official SDK (unchanged) |
| Google | `GeminiFlyerReader` | `POST /v1beta/interactions` |
| OpenAI | `OpenAiFlyerReader` | `POST /v1/responses`, `store: false` |
| Mistral | `MistralFlyerReader`, `mistralOcr` | `/v1/chat/completions`, `/v1/ocr` |
| Hybrid | `HybridFlyerReader` | OCR, then the image **and** the transcript to a reader |

**The hybrid still sends the image.** §12.93 asks whether OCR text *combined
with* AI interpretation reads better, so dropping the image would answer a
different question. The transcript is offered as something to check against,
with the prompt saying plainly that where the two disagree **the image is
correct** — OCR loses layout, which is exactly what goes wrong on multi-column
posters.

**The new adapters use plain `fetch`, not three more SDKs.** Each is one JSON
POST with an image and a schema: no streaming, no tool loop, no retry policy
worth inheriting. Three SDKs would be three dependencies and three release
cadences added *before* a single call is authorized, and several request
shapes are unconfirmed anyway (§7), so they will need checking against a live
call however they are built.

### Every adapter refuses until its own provider is authorized

Two switches per provider, and both must be on — the same shape Anthropic's
has had since §12.89:

1. `DAALI_<PROVIDER>_CALLS_AUTHORIZED=yes` — Daaliyah's authorization. It must
   be the **word "yes"**; "true", "1" and any other value do not authorize.
2. the provider's key must be present. **Only its presence is ever read.**

And before either, two more:

- **`DAALI_NO_LIVE_READER=1`** — set by the test bootstraps before any module
  loads, checked **first**, so no test run can make a billable call whatever is
  in `.env`. This is the safeguard §12.91 item 2 bought for Anthropic, now
  covering all five providers.
- **the paid-tier check** for Gemini, described above.

**A hybrid is checked against both companies it bills.** Authorizing Mistral
is not authorizing Anthropic.

---

## 3. One combined ceiling

**$5 a day across every provider, Anthropic included** (§12.94). Not $5 each.

This is structural, not a discipline: the spend ledger's subject is the
**installation** — one row a day — and neither that row nor the ceiling check
knows what a provider is. There is nowhere for a second allowance to live.
`src/domain/flyer/combinedCeiling.test.ts` pins it down, including that $4.99
spent on one provider refuses the next provider's reading.

The money for every provider is computed by **one function**, `costMicros`,
which handles per-token billing, per-page billing (Mistral OCR) and both at
once (the hybrid).

---

## 4. Cost estimate

28 flyers per model. **Typical** uses the token counts actually measured on
the Anthropic runs (~1,850 in, ~590 out). **Reserved** is the worst case the
ledger commits before each call — and what the budget check uses.

| Model | Provider | Typical, 28 | Reserved, 28 |
|---|---|---|---|
| Gemini 3.5 Flash-Lite | gemini | $0.06 | $0.25 |
| Gemini 4 Hydrogen | gemini | $0.20 | $0.82 |
| Gemini 4 Carbon | gemini | $0.54 | $2.18 |
| GPT-6 Luna | openai | $0.01 | $0.05 |
| GPT-6.1 Terra | openai | $0.13 | $0.55 |
| GPT-6.2 Sol | openai | $0.27 | $1.09 |
| GPT-6.2 Astra | openai | $1.08 | $4.37 |
| Mistral OCR 4.1 | mistral | $0.11 | $0.11 |
| Ministral 3 14B | mistral | $0.01 | $0.04 |
| Mistral Large 4 | mistral | $0.07 | $0.26 |
| OCR + Ministral 3 14B | hybrid | $0.13 | $0.15 |
| OCR + Sonnet 5.5 | hybrid | $0.38 | $1.20 |
| **All new providers** | | **$2.99** | **$11.09** |

*(Anthropic's three, already run, were $0.61 actual.)*

---

## 5. A day-by-day schedule that stays inside $5

The budget is checked against **reserved**, so the schedule is built on the
reserved column. Three days.

| Day | Models | Reserved | Typical |
|---|---|---|---|
| **1** | Gemini: Flash-Lite, Hydrogen, Carbon | **$3.25** | $0.80 |
| **2** | OpenAI: Luna, Terra, Sol · Mistral: OCR, Ministral 14B, Large 4 · both hybrids | **$3.45** | $0.72 |
| **3** | OpenAI: GPT-6.2 Astra | **$4.37** | $1.08 |

Each day is one command, and the harness refuses before the first call if the
day's reserved total plus whatever has already been spent would cross $5:

```
npm run compare:flyers -- --provider gemini
npm run compare:flyers -- --models "GPT-6 Luna,GPT-6.1 Terra,GPT-6.2 Sol,Mistral OCR 4.1,Ministral 3 14B,Mistral Large 4,OCR + Ministral 3 14B,OCR + Sonnet 5.5"
npm run compare:flyers -- --models "GPT-6.2 Astra"
```

Day 3 is a single model because its reserved cost is $4.37 on its own. If the
first two days come in near the typical figures, day 3 could be merged in —
but the schedule is built so that no day *can* exceed the ceiling, not so that
it probably will not.

**Same inputs as the Sonnet benchmark**, so the results compare: the 28 flyers
in `C:\Users\dtate\Downloads\daali-desktop-designs-dec2\flyers\`, the answer
sheet unchanged at `9966b1b514c16783b138d728b55bb473dabc50f06944ac82f4502f944cc0e92a`,
`flyer15.png` excluded, the same instructions and schema, and the same scoring
by kind — invented / wrong field / wrong extraction / missing. Sonnet run 2
scored **96 of 122**.

---

## 6. The exact variables, in `C:\Users\dtate\Downloads\squares\daali-m1a\.env`

Add the key, then the authorization. **Nothing reads, prints, logs or commits
a key's value — only whether it is set.** `.env` is gitignored.

| Provider | Key variable | Authorization variable | Also required |
|---|---|---|---|
| Anthropic | `ANTHROPIC_API_KEY` | `DAALI_REAL_API_CALLS_AUTHORIZED=yes` | — *(already set)* |
| Google Gemini | `GEMINI_API_KEY` | `DAALI_GEMINI_CALLS_AUTHORIZED=yes` | **`DAALI_GEMINI_PAID_TIER=yes`** |
| OpenAI | `OPENAI_API_KEY` | `DAALI_OPENAI_CALLS_AUTHORIZED=yes` | — |
| Mistral | `MISTRAL_API_KEY` | `DAALI_MISTRAL_CALLS_AUTHORIZED=yes` | — |
| Hybrid | *(uses the two above)* | both providers' authorizations | — |

No account was created. Creating them is yours to do.

---

## 7. What the documentation did NOT settle

Recorded so nobody treats an estimate as a fact.

| | |
|---|---|
| Gemini image tokens | the docs give **two different** tiling rules (768-px tiles vs a "crop unit" approximation) and do not reconcile them. The per-flyer token count is an estimate |
| Gemini 4 stage | no Stable/Preview badge appears on the Gemini 4 cards |
| Gemini `generateContent` schema field | `responseSchema` vs `responseJsonSchema` could not be confirmed; the adapter uses the documented **Interactions** path instead |
| OpenAI image tokens | only `gpt-6-astra` appears in the sizing and multiplier tables. Luna, Terra, Sol and Astra's counts are estimates |
| OpenAI structured output + images | the guide never shows them together. Unconfirmed |
| Mistral OCR per-page unit | priced "per 1,000 pages"; **that one image counts as one page is assumed**, not documented |
| Mistral training default | depends on a per-product default the docs do not state |
| Mistral opt-out | **no mechanism found on any official page** |
| Mistral privacy policy | returned a navigation stub twice; retention language unverified |
| Mistral model ids | the vision page's ids differ from the model pages' slugs; two models it recommends are past their retirement dates |

The first live call to each provider should be a **two-flyer validation run** —
the practice that caught a schema error for a fifth of a cent on the Anthropic
run, before it could fail all 84 readings.

---

## 8. What needs a decision before any call

1. **Gemini must be on a paid, billing-enabled project.** Its unpaid tier
   trains on submitted content, permits human review, and its own terms say
   not to send personal information to it. Daali refuses it until
   `DAALI_GEMINI_PAID_TIER=yes`.
2. **Mistral's training and retention position is unresolved** from public
   documentation. Worth confirming with Mistral before real flyers are sent.
3. **Accounts and keys** for Gemini, OpenAI and Mistral, then the three
   authorization variables.
4. **Then** the schedule in §5, over three days, inside one $5.
