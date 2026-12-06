# Provider evaluation — revised plan, for approval

**For Daaliyah**, under addendum §12.95 and §12.96. **Nothing in this document
has been run, and nothing about spending has been changed.** The $5 combined
daily ceiling stands exactly as it is.

---

## A. Outstanding technical verification

### A1. Gemini prices, quoted as printed

From **https://aistudio.google.com/docs/pricing**, Standard tab, "Paid Tier,
per 1M tokens in USD":

| Model id, as the page prints it | Input | Output | Free tier |
|---|---|---|---|
| `gemini-3.5-flash-lite` | `$0.30 (text / image / video / audio)` | `$2.50` | `Free of charge` |
| `gemini-4-hydrogen` | `$1.50` | `$7.50` | `Free of charge` |
| `gemini-4-carbon` | `$4.00` | `$20.00` | `Not available` |

**$1.50 / $7.50 applies now, in December 2026.** The page attaches **no date
qualifier** to Gemini 4 Hydrogen — the cells read exactly `$1.50` and `$7.50`,
with no "through" or "starting" wording anywhere in that section.

**The dated pricing belongs to a different model.** `gemini-3.8-flash` reads:

> Input price | Free of charge | `$0.75 through December 31, 2026. $1.50 starting January 1, 2027.`
> Output price (including thinking tokens) | Free of charge | `$3.75 through December 31, 2026. $7.50 starting January 1, 2027.`

`gemini-3.8-flash` is **not** in the evaluation. **No correction to the cost
table is needed** — the figures were already right.

One thing worth knowing: `gemini-4-argon` is deprecated, and from **15 December
2026** its requests "will automatically route to Gemini 4 Carbon
(`gemini-4-carbon`) at Gemini 4 Carbon rates". Daali does not use argon.

**Gemini is paid tier only.** Enforced in code: without
`DAALI_GEMINI_PAID_TIER=yes` the adapter refuses and says why.

### A2. Mistral — held entirely, and enforced

**No testing of any kind, synthetic flyers included** (§12.96). This is now a
**hold in the code**, which is stronger than "not authorized": an
authorization is a variable you set when ready, a hold survives somebody
setting that variable. It covers Mistral OCR, the Mistral chat models, and
both hybrids that would send anything to Mistral. **No environment variable
lifts it** — lifting it is a change to `src/domain/flyer/providers.ts`, which
means a commit and a reason.

It is checked in two places: at the reader gate, and inside the OCR function
itself, so a caller that somehow skipped the gate still sends nothing.

**What remains unconfirmed, exactly:**

| | |
|---|---|
| **Training, by default** | Mistral's Commercial Terms §4.2 say it will not train on customer data **"except … when you (i) opted-in to training on a Mistral AI Product set to opt-out by default or (ii) have not opted-out of training on a Mistral AI Product set to opt-in by default."** So the answer depends on each product's default — and **the documentation never states what La Plateforme's default is** |
| **Labs / Preview models** | §4.3 says these **do** train on your data, and that "the opt-out preferences you selected for other Mistral AI Products (including through zero data retention) **does not apply**" to them. It is not stated which models count as Preview |
| **Opt-out mechanism** | **None could be found on any official page** — no console setting, no form, no address. The terms reference "opted-out" and "zero data retention" without saying how either is exercised |
| **Retention period** | No period is stated for API inputs and outputs. The data-processing addendum says personal data is kept for "the duration of the Agreement" and becomes inaccessible 30 days after termination — that is a processor clause, not a retention answer |
| **Privacy policy** | `https://legal.mistral.ai/terms/privacy-policy` returned a navigation stub on two attempts, so its language is unverified |
| **Free vs paid API tier** | Whether a free API tier exists, and whether its terms differ, is unconfirmed |

**The question to send Mistral** — ready to paste:

> We are evaluating Mistral OCR and your vision-capable chat models for a
> product that reads event flyers. The images contain personal data: promoter
> names, telephone numbers and street addresses.
>
> Before we send anything, including test images, please confirm in writing:
>
> 1. For La Plateforme API usage on a paid account, is the default **opt-in or
>    opt-out** of model training? Your Commercial Terms §4.2 make this depend
>    on each product's default, but we cannot find that default stated.
> 2. How exactly do we **opt out** of training? Is it a setting in the console,
>    a contract term, or a written request — and to whom?
> 3. Which models are classed as **"Labs or Preview Models"** under §4.3? We
>    need the list, because §4.3 says our opt-out does not apply to them.
> 4. **How long** are API inputs and outputs retained, and does that differ for
>    `mistral-ocr-4-1` versus the chat models?
> 5. Is **zero data retention** available on a standard paid account, and how is
>    it enabled?
> 6. Are inputs **reviewed by humans** at any point, for abuse monitoring or
>    otherwise?
> 7. Does any of the above differ between a free tier and a paid tier?

### A3. The stand-in fallback — proof

**The decision now lives in one pure function**, `readerDecision()` in
`src/domain/flyer/readerDecision.ts`, and the upload route only calls it. A
decision inside a route cannot be proved; this one can.

There are exactly three outcomes, and **the fallback to the stand-in happens
on exactly one condition**: `DAALI_NO_LIVE_READER=1`, which only a test
bootstrap sets. Every other failure — not authorized, no key, held provider,
unpaid tier, unknown model — **refuses**.

**The tests**, in `src/domain/flyer/readerDecision.test.ts`:

| test | what it holds |
|---|---|
| **`THE STAND-IN FALLBACK HAPPENS ON EXACTLY ONE CONDITION`** | fully configured → real reader; add that one variable → stand-in, and it says why |
| **`EVERY OTHER FAILURE REFUSES, and is never a silent stand-in`** | five broken configurations, all refuse |
| **`A RUNNING APPLICATION CANNOT FALL BACK, whatever else is wrong`** | every way the configuration can be broken, with that variable absent, answers "refuse" |
| `no model in the catalogue can be reached without its own gates` | selecting a model is not authorizing it |
| `MISTRAL IS HELD, and no variable lifts it` | the hold, over five model ids |

`DAALI_NO_LIVE_READER` appears in `scripts/test-alias-only.mjs` and
`scripts/test-env-first.mjs` and **nowhere else** — not in `.env`, not in
`.env.example`, and no product code sets it.

**Why this matters more than a status code:** a refusal is visible — the
organizer sees the approved line and their flyer is still saved. A silent
stand-in is not: "Stand-in: Comedy Night" in the event name field looks
exactly like a reading.

**`NO TEST RUN CAN MAKE A BILLABLE CALL, whatever is in .env` still exists and
passes.** It is in `src/db/flyer-upload.integration.test.ts`, is a required
named guarantee in CI, and asserts on **spend**: with the reader selected and
authorized, the ledger must not move.

### A4. Head, branch, push, variables

| | |
|---|---|
| Branch | `feat/daali-events-slice-d1` |
| Head | **see the report accompanying this document** |
| Pushed | yes, plain `git push` |
| `main` | `c0df772c…`, untouched |

Variables present in `.env` — **presence only, no value read**:

| | |
|---|---|
| `ANTHROPIC_API_KEY` | **set** |
| `DAALI_REAL_API_CALLS_AUTHORIZED` | **yes** |
| `DAALI_FLYER_READER` | `claude` |
| `DAALI_FLYER_MODEL` | `claude-sonnet-5-5` |
| `GEMINI_API_KEY`, `OPENAI_API_KEY`, `MISTRAL_API_KEY` | **not set** |
| `DAALI_GEMINI_CALLS_AUTHORIZED`, `DAALI_OPENAI_CALLS_AUTHORIZED`, `DAALI_MISTRAL_CALLS_AUTHORIZED` | **not set** |
| `DAALI_GEMINI_PAID_TIER` | **not set** |

---

## B. The revised plan

### B1. The shortest sensible schedule

**One session, two steps.** The three-day schedule existed only to fit the $5
ceiling; §12.95 says not to stretch it for that reason.

| Step | What | Why separate |
|---|---|---|
| **1. Validation** | 2 flyers on each of the 9 candidates | $1.14 at most. It caught a schema error on the Anthropic run that would have failed all 84 readings, for a fifth of a cent |
| **2. The run** | 28 flyers × 9 candidates = 252 readings | One command per provider; back to back |

**The nine candidates** (§12.97): **Gemini** Flash-Lite, Hydrogen, Carbon ·
**OpenAI** Luna, Terra, Sol, Astra · **two OpenAI hybrids** — Luna→Sol and
Sol→Astra.

**Both hybrids are two passes on one provider**: the first transcribes the
flyer verbatim, the second is given the image **and** that transcript, with
the prompt saying that where the two disagree the image is correct. Having
both answers §12.97's point — the cheapest transcriber cannot show what the
approach is capable of, because pass two then inherits a transcript that is
wrong rather than merely thin.

**Mistral is a held step with its own cost**, below. It runs only when its
privacy position is resolved, and is in no total above.

### B2. Budget, for your approval — nine candidates (§12.97)

| Candidate | Estimated, 28 | Maximum, 28 | Validation (2) |
|---|---|---|---|
| Gemini 3.5 Flash-Lite | $0.06 | $0.25 | $0.02 |
| Gemini 4 Hydrogen | $0.20 | $0.82 | $0.06 |
| Gemini 4 Carbon | $0.54 | $2.18 | $0.16 |
| GPT-6 Luna | $0.01 | $0.05 | $0.0039 |
| GPT-6.1 Terra | $0.13 | $0.55 | $0.04 |
| GPT-6.2 Sol | $0.27 | $1.09 | $0.08 |
| GPT-6.2 Astra | $1.08 | $4.37 | $0.31 |
| Transcribe (Luna) + GPT-6.2 Sol | $0.28 | $1.15 | $0.08 |
| **Transcribe (Sol) + GPT-6.2 Astra** *(new, §12.97)* | $1.29 | $5.46 | $0.39 |
| | | | |
| 28-flyer runs | **$3.86** | **$15.92** | |
| Validation runs | **$0.28** | | **$1.14** |
| **TOTAL** | **$4.13 estimated** | **$17.05 maximum** | |

**270 readings** — nine candidates × (28 + 2).

> ### The figure to approve: **$18**
>
> That is the **maximum, $17.05**, rounded up. The **estimated** spend is
> **$4.13**. The gap is the reservation: the ledger commits a generous figure
> before each call and corrects it down afterwards, so a budget sized on the
> estimate would stop the run part way through.
>
> The stronger hybrid is a third of the maximum on its own ($5.85 including
> validation), because it is Astra reading after Sol transcribes — two
> expensive passes. It is in because §12.97 asks what the hybrid approach can
> do at its best, not only at its cheapest.

**Held, and not in that figure** — Mistral and its two hybrids: estimated
$0.70, maximum $1.90 including validation. Added only when its privacy
question is answered.

**The setting, and nothing has been changed.** §12.96 asks for "a simple
configuration-based solution using the existing spending safeguards". The
existing safeguard is one constant, `DEVELOPMENT_DAILY_CEILING_MICROS` in
`src/domain/flyer/quota.ts`, already enforced together by the ledger, the
route and the harness.

**The change, on your word:** that constant reads an optional variable,
defaulting to today's $5 when unset —

```
DAALI_DAILY_CEILING_USD=18
```

About five lines. Nothing else moves: one combined ledger row across all
providers, reserve-before and reconcile-after, the per-provider
authorizations, and no test able to spend anything. **The ceiling returns to
$5 as soon as the run finishes.**

### B3. What the results will contain

Built and passing already — the report renders these sections today.

| §12.96 asks for | Where it appears |
|---|---|
| **Accuracy field by field** | `FIELD BY FIELD` — one row per field per model: event name, time, venue, address, tickets/prices, sections, additional info, date |
| **Critical errors one by one** | `CRITICAL EXTRACTION ERRORS` — flyer, field, **expected**, **returned**, for the fields an organizer would have to retype |
| **Three kinds of error, apart** | `BY KIND` — **invented**, **incorrectly extracted**, **omitted**, plus *wrong field* (read correctly, filed in the wrong box) |
| **Each model and each hybrid** | every section lists each candidate separately; the hybrid is a candidate like any other |
| **Latency** | `TIME AND COST` — mean per reading, over the readings actually made |
| **Reliability** | `RELIABILITY` — readings returned, failures, retries |
| **Privacy position** | `provider-evaluation.md` §1, per provider, with links |
| **Cost, reported only** | `TIME AND COST`. The report ends "No recommendation is made here" — **nothing is ranked or dropped for being expensive** |
| **Organizer corrections per flyer** *(§12.97)* | `ORGANIZER CORRECTIONS PER FLYER` — the average, how many flyers needed none, and the worst flyer. Counts incorrect, omitted and invented; a value filed in the wrong box is **not** counted, because that is Daali's instructions to fix rather than the organizer's typing. Derived from the existing field verdicts against the unchanged sheet — **the scoring baseline is not modified** |

**One honest limitation.** You asked for start time and end time separately.
**The answer sheet records them in one bullet** — e.g. `Start time: 7 PM. End
time: NOT STATED` — so the scorer has one `time` field, and separating them
would mean changing the sheet, which §12.81 forbids after results are seen.
The report says so where the field appears, and any flyer whose sheet entry
distinguishes them shows the expected and returned text in the critical-errors
list, so nothing is hidden.

**Comparability is unchanged**: the same 28 flyers, the answer sheet at
`9966b1b514c16783b138d728b55bb473dabc50f06944ac82f4502f944cc0e92a`,
`flyer15.png` excluded, the same instructions and schema, the same scoring —
so every number sits beside Sonnet run 2's **96 of 122**.

---

## What is needed from you

1. **Approve the budget figure** (proposed: **$12**). I change one constant to
   read one variable, and nothing else.
2. **Accounts and keys** for Gemini and OpenAI, then
   `DAALI_GEMINI_CALLS_AUTHORIZED=yes`, `DAALI_GEMINI_PAID_TIER=yes`,
   `DAALI_OPENAI_CALLS_AUTHORIZED=yes`.
3. **Send Mistral the question** in A2. Until it is answered Mistral stays
   held, in code.
