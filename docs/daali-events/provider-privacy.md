# Privacy and retention — OpenAI API and Google's paid Gemini tier

Addendum §12.100 item 8. **Mistral stays on hold and is not covered here.**

Read from each provider's own documentation on **7 December 2026**. Every claim
below carries the sentence as printed and the URL it was read on. Nothing is
filled in from memory, and where a provider does not state something the gap is
recorded as a gap — the list at the end is as much of the answer as the quotes
are.

**Three URLs moved**, and the live pages were used:

| was | now |
|---|---|
| `platform.openai.com/docs/guides/your-data` | `developers.openai.com/api/docs/guides/your-data` |
| `ai.google.dev/gemini-api/terms` | `aistudio.google.com/docs/terms` |
| `openai.com/policies/business-terms/` | `openai.com/policies/services-agreement/` |

---

## The short answer, side by side

| | OpenAI API | Gemini API, paid tier |
|---|---|---|
| Trained on by default | **No** | **No** |
| Opt-in that reverses that | feedback mechanisms (click-path not documented) | **two**: sharing a log dataset, and the **Contributor Tier** |
| Abuse-monitoring retention | **up to 30 days** | **55 days** (from a page that never says "Paid Services") |
| Zero retention | **Yes** — approval by OpenAI, sales-gated | **No equivalent for abuse logs.** The docs send you to Vertex AI |
| Data residency | **Yes** — regional projects and endpoints, sales-gated, +10% on newer models | **Not documented at all** for this surface |
| Human review | employees **and named third-party contractors** | "only by authorized Google employees" |
| DPA | yes, dated | yes, versioned (no date) |

**The one line that matters most for Daali:** on the paid tier neither provider
trains on our flyers, and both keep them for roughly a month for abuse
monitoring. The difference is not in the default — it is in what you can do
about the default, and there OpenAI documents two controls that Google does not
offer on this API at all.

---

## What Daali actually sends

Worth stating before any of it is weighed. A flyer is a **public marketing
image** the organizer has already published or is about to. It is not a
contributor's name, email, payment or pass. Nothing in the flyer-reading path
sends a contributor record to any provider, and the reading is one request with
no conversation state.

So the retention question here is "a copy of a poster sits in an abuse log for
a month", not "our contributor list leaves the country". That does not make the
answer uninteresting — it makes it proportionate, and it is the reason none of
the gaps below is a blocker for the evaluation.

Two things would change that assessment, and neither is in scope now: a flyer
that a host has not yet published, and any later feature that sends anything
other than the flyer image.

---

## (A) OpenAI — the API platform

Not ChatGPT. Everything below is the API.

### A1. Training use — no, by default

> "Your data is your data. As of March 1, 2023, data sent to the OpenAI API is
> not used to train or improve OpenAI models (unless you explicitly opt in to
> share data with us)."

— <https://developers.openai.com/api/docs/guides/your-data> (**no date printed
on this page**)

The contract says the same thing, and that page *is* dated:

> "OpenAI will only use Customer Content as necessary to provide Customer with
> the Services, comply with applicable law, enforce the OpenAI Policies, and
> prevent abuse. OpenAI will not use Customer Content to develop or improve the
> Services, unless Customer explicitly agrees to such use."

— OpenAI Services Agreement §4.2, <https://openai.com/policies/services-agreement/>
— "Updated: December 1, 2025 / Effective: January 1, 2026". The agreement
defines "Customer Content" as "the Input and the Output".

It is **opt-in, not opt-out**. The endpoint table on the `your-data` page prints
"No" under "Data used for training" for every endpoint.

### A2. Retention — up to 30 days, in two separate stores

> "By default, abuse monitoring logs are generated for all API feature usage and
> retained for up to 30 days, unless longer retention is required by law, or is
> reasonably necessary to protect our services or any third party from harm."

— <https://developers.openai.com/api/docs/guides/your-data>

OpenAI separates **abuse monitoring logs** from **application state**, and the
two are governed differently. For the endpoint Daali uses:

> "Except as noted below, the Responses API has a 30 day Application State
> retention period by default, or when the `store` parameter is set to `true`.
> In those cases, response data will be stored for at least 30 days."

Note "**at least** 30 days" on application state against "**up to** 30 days" on
abuse logs. **Daali already sends `store: false`** on every call
(`OpenAiFlyerReader` in `src/lib/flyer/providerReaders.ts`), so the application
state half does not apply to us. The abuse-log half does, and `store: false`
does not touch it — see A3.

### A3. Zero retention — yes, but approval-gated, and `store: false` is not it

> "Eligible customers may have their customer content excluded from these abuse
> monitoring logs ... by getting approved for the Zero Data Retention or
> Modified Abuse Monitoring controls. Currently, these controls are subject to
> prior approval by OpenAI and acceptance of additional requirements."

> "Get in touch with our sales team to learn more about these offerings and
> inquire about eligibility." (→ <https://openai.com/contact-sales>)

Once approved it is configured at Settings → Organization → Data controls → Data
Retention, per organization or per project.

**What it excludes.** Two carve-outs survive ZDR and both are quoted as printed:

> "Image and file inputs are scanned for CSAM content upon submission. If the
> classifier detects potential CSAM content, the image will be retained for
> manual review, even if Zero Data Retention, Modified Abuse Monitoring, or
> Private Retention with PSP is enabled."

> "...we reserve the right to make models ineligible for Zero Data Retention or
> Modified Abuse Monitoring for specific customers if reasonably necessary to
> investigate or prevent severe risk activity, as notified in advance to the
> impacted customers in writing."

**`store: false` is NOT zero retention, and this is the single most
misreadable thing in either provider's docs.** `store` is a per-request
parameter governing application state. ZDR is an approved organization-level
control that additionally removes content from the abuse logs — and then forces
`store` to `false` regardless of the request:

> "When Zero Data Retention is enabled for an organization, the `store`
> parameter will always be treated as `false`, even if the request attempts to
> set the value to `true`."

**Stated honestly: OpenAI nowhere prints a sentence saying the two are
different.** That reading is drawn from the structure of the quotes above, not
from a sentence we can cite. It is the conservative reading, and the one to act
on: sending `store: false`, as Daali does, buys nothing against the 30-day abuse
log.

### A4. Where data is processed — a documented residency option

> "Data residency is a project configuration option that lets you choose the
> location of infrastructure OpenAI uses to provide services."

> "Eligible organizations can enable data residency when creating a project in
> the API Platform. Data residency endpoints are charged a 10% uplift for models
> released on or after March 5, 2026, that are eligible for data residency."

> "**Contact sales** to discuss your data residency needs and become eligible."

— <https://developers.openai.com/api/docs/guides/data-residency> (**no date
printed**)

> "The project's residency region can't be changed after creation. To select a
> different region, create a new project."

Regions named in the support table: United States; Europe (EEA + Switzerland);
Australia; Canada; India; Japan; South Korea. Documented regional prefixes:
`us.` `eu.` `au.` `ca.` `gb.` `in.` `jp.` `kr.` `sg.` `ae.` + `api.openai.com`.
The two lists do not match exactly and both are reported as printed.

It does not cover everything:

> "Data residency does not apply to system data, which may be stored and
> processed outside the selected region."

### A5. Human review — employees and contractors, named

> "Our access to API business data stored on our systems is limited to (1)
> authorized employees that require access for engineering support,
> investigating potential platform abuse, and legal compliance and (2)
> specialized third-party contractors who are bound by confidentiality and
> security obligations, solely to review for abuse and misuse."

— <https://openai.com/enterprise-privacy/> — "Updated: January 8, 2026"

The sub-processor list names them: **TaskUs, LLC** (Philippines) and
**Accenture International Limited** (US / Canada / Philippines), both against
"API", purpose "Moderation of content".

### A6. DPA and sub-processors

- DPA: <https://openai.com/policies/data-processing-addendum/> — "Effective:
  January 1, 2026"
- Sub-processor list: <https://openai.com/policies/sub-processor-list/> — "Last
  updated: October 14, 2026". Infrastructure sub-processors against "API":
  Cloudflare, Microsoft, CoreWeave, Oracle Cloud, Google Cloud, AWS, Cerebras;
  plus Snowflake and Cinder, both footnoted "Except where Zero Data Retention
  (ZDR) is used".
- Objecting to a new sub-processor: OpenAI "will work with Customer to address
  its concerns and offer commercially reasonable alternatives or solutions",
  with termination as the fallback (DPA §2.9).

---

## (B) Google — the Gemini API on the paid tier

### What "paid tier" means, quoted first, because everything below depends on it

> "Your access to Gemini API is a 'Paid Service' only when accessing the API
> through a Cloud Project associated with an active billing account."

— <https://aistudio.google.com/docs/terms> — "Effective March 23, 2026"

**Daali's project qualifies**: billing is attached (§12.98) and
`DAALI_GEMINI_PAID_TIER=yes` is what the adapter enforces before any Gemini
call. On the *unpaid* tier Google uses prompts and responses to train, and
human reviewers read them — so the paid-tier gate is not bookkeeping, it is the
whole difference.

### B1. Training use — no on the paid tier, and two opt-ins that undo it

> "When you use Paid Services, including, for example, the paid quota of the
> Gemini API, Google doesn't use your prompts (including associated system
> instructions, cached content, and files such as images, videos, or documents)
> or responses to improve our products, and will process your prompts and
> responses in accordance with the Data Processing Addendum for Products Where
> Google is a Data Processor."

— <https://aistudio.google.com/docs/terms> — "Effective March 23, 2026"

**Two documented ways to turn that off, and one of them has Daali's name on it.**

1. **Sharing a log dataset.** "When you share a dataset with Google, your logs
   in that dataset, including requests and responses, will be processed in
   accordance with our Terms for 'Unpaid Services,' meaning the dataset may be
   used to develop and improve Google products, services, and machine learning
   technologies, including improving and training our models."

2. **The Gemini API Contributor Tier.** "The Gemini Contributor Tier allows
   developers to get discounted token costs on select models in exchange for
   permission to use data from those models to provide, improve, and develop
   Google products and services and machine learning technologies." Up to 50%
   off. Models listed as supported: **Gemini 4 Argon and Gemini 4 Hydrogen.**

— <https://aistudio.google.com/docs/logs-policy> (**no date printed**)

> **Gemini 4 Hydrogen is a candidate in this evaluation, and the Contributor
> Tier is a 50%-off offer attached to it that grants Google training rights
> over everything sent.** Daali has not enabled it and must not. Noting it here
> because a discount that large is exactly the thing someone enables later
> without reading what it costs. It is invite-only and currently a private
> preview, so there is nothing to switch off today.

**Also on by default and easy to miss:** developer-owned logging.

> "Logging is on by default for Interactions API calls, and for Generate Content
> API calls in projects created on or after October 26, 2026."

Daali calls `generateContent`. These logs are private to the Cloud project and
are a different store from abuse monitoring, retained 55 days by default and
settable to 7, 14, 28 or 55 in AI Studio. They are only shared with Google if
someone chooses to share them.

### B2. Retention — 55 days, and the citation is weaker than it looks

The **terms give no number**:

> "For Paid Services, Google logs prompts and responses for a limited period of
> time, solely for detecting and preventing violations of the Prohibited Use
> Policy ... This data may be stored transiently or cached in any country in
> which Google or its agents maintain facilities."

The number is on a different page:

> "Google retains the following data for fifty-five (55) days for the purposes
> of detecting and preventing violations of the Prohibited Use Policy ...
> Prompts ... Contextual Information ... Output"

— <https://aistudio.google.com/docs/usage-policies> (**no date printed**)

**Flagged rather than smoothed over:** that page is scoped to "the Gemini API
and AI Studio" and **never uses the words "Paid Services"**. Google does not
print "55 days" and "Paid Services" in the same sentence anywhere that was
reached. The two are connected here because the stated purpose is *verbatim
identical* to the paid-tier clause in the terms — a strong inference, and still
an inference.

**Caching, and this one is model-generation specific:**

> "**Gemini 3 and earlier models**: Cached data stays strictly in RAM (not at
> rest) ... **Gemini 4 models**: To increase cache hit rates, evicted prefixes
> may be stored at rest in durable storage (SSD) for up to 12 hours."

Both Gemini candidates in this evaluation are Gemini 4.

### B3. Zero retention — not available on this API

> "**If your workload requires guaranteed zero data retention or enterprise data
> processing agreements, use Vertex AI.**"

— <https://aistudio.google.com/docs/zdr> (**no date printed**)

That page describes "what is commonly referred to as zero data retention" as
something assembled by avoiding features — don't use Grounding, set `store:
false` on the Interactions API, don't configure session resumption, delete
uploaded files, avoid explicit caching. **None of it touches the abuse log**,
which is the one Daali's flyers land in.

It twice mentions "Projects with an approved zero data retention exception",
but **no eligibility criteria, application route or contact is documented
anywhere** that was reached.

**So the asymmetry is real and is the single clearest difference between the two
providers:** OpenAI has an approval-gated switch that removes content from abuse
logs. Google's Gemini Developer API has no such switch, and its own docs say to
go elsewhere if you need one.

### B4. Where data is processed — not documented

> "This data may be stored transiently or cached in any country in which Google
> or its agents maintain facilities."

— <https://aistudio.google.com/docs/terms> — "Effective March 23, 2026"

The DPA says the same (§10.1). **No data-residency or regional-processing option
is documented for the paid Gemini Developer API.** `docs/available-regions` was
read in full and is about where you may *access* the service from, not where
data is processed; the complete docs index (`aistudio.google.com/llms.txt`) has
no residency page at all.

This is "not stated", not "unavailable" — but it is a real difference from
OpenAI, which documents the option in detail. **Do not read OpenAI's regional
endpoints across to Google.**

### B5. Human review — authorized Google employees

> "Data can be accessed for human review only by authorized Google employees via
> an internal governance assessment and review management platform. When data is
> logged for abuse monitoring, it is used solely for the purpose of policy
> enforcement and preventing policy violations. It is not used to train or
> fine-tune any AI/ML models besides those used specifically for policy
> enforcement."

— <https://aistudio.google.com/docs/usage-policies> (**no date printed**)

Narrower on its face than OpenAI's, which names contractors. **Whether
non-employee contractors ever review paid-tier Gemini content is not stated**;
the DPA's §7.1.2 mentions "employees, contractors and Subprocessors"
generically. Do not read OpenAI's contractor disclosure across to Google either.

### B6. DPA and sub-processors

- DPA: <https://business.safety.google/processorterms/> — "Google Data
  Processing Addendum, **Version 10**". **No calendar date**; its effective date
  is whenever the customer accepted it.
- Sub-processors: <https://business.safety.google/subprocessors/> (URL verified
  to resolve; **contents not read**, so no entity list for Gemini).
- Objecting to a new sub-processor: the only documented remedy is "terminating
  the Agreement for convenience" within 90 days (DPA §11.4(b)).
- Prompts and responses fall under the processor DPA; **telemetry, account and
  usage data fall under Google's controller-to-controller terms** instead
  (<https://business.safety.google/controllerterms/>). Two different regimes for
  one API.

---

## What is NOT confirmed

Listed because an unanswered question that looks answered is worse than one
that looks open.

**OpenAI**

1. No date stamp on the `your-data` or `data-residency` docs pages, so there is
   no way to tell how current the 30-day figure or the ZDR terms are. Only the
   `openai.com/policies/*` pages carry dates.
2. The concrete click-path for opting **in** to training is not documented.
3. No sentence states whether `store: false` is or is not equivalent to ZDR. The
   conservative reading is taken above; it is a reading.
4. `openai.com/policies/service-specific-terms/` returns **404**, although the
   Services Agreement references it as part of "OpenAI Policies".
5. The residency region list and the regional domain prefixes do not reconcile.
6. The Trust Portal is gated and was not reached, so SOC 2 scope is unverified.

**Google**

7. No day-count for paid-tier retention in the terms themselves — see B2. A
   compliance reviewer will challenge the 55-day figure's provenance, and they
   would be right to.
8. No documented route to request the "approved zero data retention exception"
   the ZDR page refers to.
9. No data-residency documentation for this API surface at all.
10. No paid-tier statement on whether contractors review content.
11. **No date on any Gemini docs page except the terms.** The 55-day figure, the
    ZDR guidance and the Contributor Tier details are all undated.
12. No calendar date on the DPA — "Version 10" only.
13. Google's sub-processor list was not read, so no entities are named.
14. Vertex AI / Gemini Enterprise Agent Platform was left alone per §12.94's
    scope, except where Google's own ZDR page points at it. **If guaranteed zero
    retention or residency ever becomes a requirement, that is the next read:**
    <https://docs.cloud.google.com/gemini-enterprise-agent-platform/resources/zero-data-retention>

**Both.** No account was created, no key was used, nothing was logged into, and
no paid call was made in producing this.

---

## Mistral

On hold under §12.96 and untouched. `HELD_PROVIDERS.mistral` refuses every call
and no environment variable lifts it. The outstanding question to send Mistral,
and the list of what cannot be confirmed without them, is unchanged in
[`provider-evaluation.md`](./provider-evaluation.md).
