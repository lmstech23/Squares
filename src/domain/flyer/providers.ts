/**
 * Every reading provider Daali can be pointed at - M1a slice D2, prepared
 * under addendum §12.93 and §12.94.
 *
 * ONE TABLE, AND NOTHING ELSE KNOWS A PRICE OR A MODEL ID. §12.93 requires
 * that "Daali remains provider-independent, so the model can be switched
 * without rebuilding the Events module". That is only true if adding a
 * provider is adding a row here and an adapter behind the existing
 * `FlyerReader` interface - never a branch in a route, a command or a screen.
 *
 * A PRICE IS PART OF THE SAFETY MODEL, NOT A FOOTNOTE. The $5 a day is
 * enforced from a ledger in micros, so a model whose price Daali does not know
 * cannot be reconciled and must not be callable. That is why every row carries
 * its own prices and why an unrecognised model id is never passed through.
 *
 * ONE CEILING ACROSS ALL OF THEM (§12.94). The ledger subject is the
 * installation, not the provider, so Anthropic, Gemini, OpenAI, Mistral and
 * the hybrid all draw down one $5. See `INSTALLATION_SUBJECT`.
 *
 * EVERY FIGURE HERE WAS READ FROM THE PROVIDER'S OWN DOCUMENTATION on
 * 6 December 2026, not from memory. The pages, the quotes and what could NOT
 * be confirmed are in `docs/daali-events/provider-evaluation.md`. Where a
 * figure is uncertain the doc says so, and the row is marked below.
 */

export type ProviderId = 'anthropic' | 'gemini' | 'openai' | 'mistral' | 'hybrid'

/** How a provider bills one reading. */
export type Billing = {
  /** Dollars per million input tokens. */
  inPerMTok?: number
  /** Dollars per million output tokens. */
  outPerMTok?: number
  /**
   * Micros per page, for a per-page product. Mistral's OCR is priced "per
   * 1,000 pages", so $4/1000 pages is 4,000 micros a page.
   */
  perPageMicros?: number
}

export type ModelChoice = Billing & {
  /** The name a report prints. */
  name: string
  /** For a two-pass hybrid: the model that produces the transcript first. */
  transcribeModelId?: string
  /**
   * The id actually SENT to the API, when `id` is a configuration name rather
   * than a model the provider knows. A hybrid's `id` names an arrangement, not
   * a model, and sending it would be a 404 at best.
   */
  readModelId?: string
  /** Dollars per million tokens for that first pass. */
  transcribeInPerMTok?: number
  transcribeOutPerMTok?: number
  /** The exact id sent to the API. */
  id: string
  provider: ProviderId
  /**
   * For the hybrid only: the OCR model whose text is handed to this model
   * alongside the image.
   */
  ocrModelId?: string
  /**
   * True when the published documentation did not let us confirm something
   * that matters for cost or correctness. Named in the evaluation doc.
   */
  unconfirmed?: string
}

/**
 * What one reading reports back, whatever billed it.
 *
 * TOKENS OR PAGES, NEVER BOTH ASSUMED. A per-page product reports pages and no
 * tokens; a token product reports tokens and no pages; the hybrid reports
 * both, because it is both. `costMicros` below is the only place that turns
 * any of them into money.
 */
export type ReadingUsage = {
  inputTokens?: number
  outputTokens?: number
  pages?: number
  /** The first pass of a two-pass hybrid, billed at its own price. */
  transcribeInputTokens?: number
  transcribeOutputTokens?: number
}

/**
 * The providers, and the models worth evaluating on each.
 *
 * WHY THESE AND NOT EVERY MODEL A PROVIDER SELLS: §12.93 sets accuracy first,
 * then reliability, speed and cost, so each provider contributes its cheapest
 * capable model and its most capable one. Evaluating ten models would spend
 * the ceiling without answering the question.
 */
export const MODELS: readonly ModelChoice[] = [
  // --- Anthropic. The benchmark; already run (§12.90 to §12.92). ----------
  { provider: 'anthropic', name: 'Haiku 5.5', id: 'claude-haiku-5-5', inPerMTok: 0.1, outPerMTok: 0.5 },
  { provider: 'anthropic', name: 'Sonnet 5.5', id: 'claude-sonnet-5-5', inPerMTok: 2, outPerMTok: 10 },
  { provider: 'anthropic', name: 'Opus 5.5', id: 'claude-opus-5-5', inPerMTok: 4, outPerMTok: 20 },

  // --- Google Gemini. ------------------------------------------------------
  // Image input is charged at the same per-token rate as text on these models.
  {
    provider: 'gemini',
    name: 'Gemini 3.5 Flash-Lite',
    id: 'gemini-3.5-flash-lite',
    inPerMTok: 0.3,
    outPerMTok: 2.5,
  },
  {
    provider: 'gemini',
    name: 'Gemini 4 Hydrogen',
    id: 'gemini-4-hydrogen',
    inPerMTok: 1.5,
    outPerMTok: 7.5,
  },
  {
    provider: 'gemini',
    name: 'Gemini 4 Carbon',
    id: 'gemini-4-carbon',
    inPerMTok: 4,
    outPerMTok: 20,
    unconfirmed: 'the docs give two different image-tiling rules; the token count per flyer is an estimate',
  },

  // --- OpenAI. -------------------------------------------------------------
  {
    provider: 'openai',
    name: 'GPT-6 Luna',
    id: 'gpt-6-luna',
    inPerMTok: 0.1,
    outPerMTok: 0.5,
    unconfirmed: 'not in the images guide sizing table, so its image-token count is an estimate',
  },
  { provider: 'openai', name: 'GPT-6.1 Terra', id: 'gpt-6.1-terra', inPerMTok: 1, outPerMTok: 5 },
  { provider: 'openai', name: 'GPT-6.2 Sol', id: 'gpt-6.2-sol', inPerMTok: 2, outPerMTok: 10 },
  { provider: 'openai', name: 'GPT-6.2 Astra', id: 'gpt-6.2-astra', inPerMTok: 8, outPerMTok: 40 },

  // --- Mistral. ------------------------------------------------------------
  // OCR alone returns text, not an extraction: it is evaluated as the first
  // half of the hybrid, and on its own only to see what the text layer costs.
  {
    provider: 'mistral',
    name: 'Mistral OCR 4.1',
    id: 'mistral-ocr-4-1',
    perPageMicros: 4_000,
    unconfirmed: 'priced "per 1,000 pages"; that one image counts as one page is assumed, not documented',
  },
  { provider: 'mistral', name: 'Ministral 3 14B', id: 'ministral-14b-2512', inPerMTok: 0.2, outPerMTok: 0.2 },
  { provider: 'mistral', name: 'Mistral Large 4', id: 'mistral-large-4-0', inPerMTok: 0.7, outPerMTok: 2.1 },

  // --- The hybrid: OCR text PLUS the image, to one model (§12.94). ---------
  // Billed as both: the OCR page and the model's tokens.
  {
    provider: 'hybrid',
    name: 'OCR + Ministral 3 14B',
    id: 'hybrid-ocr-ministral-14b',
    readModelId: 'ministral-14b-2512',
    ocrModelId: 'mistral-ocr-4-1',
    inPerMTok: 0.2,
    outPerMTok: 0.2,
    perPageMicros: 4_000,
  },
  {
    provider: 'hybrid',
    name: 'OCR + Sonnet 5.5',
    id: 'hybrid-ocr-sonnet',
    readModelId: 'claude-sonnet-5-5',
    ocrModelId: 'mistral-ocr-4-1',
    inPerMTok: 2,
    outPerMTok: 10,
    perPageMicros: 4_000,
  },

  // --- A hybrid that touches NO held provider (§12.95, §12.96). -----------
  // The same idea - a transcript PLUS the image - with the transcription done
  // by a cheap model from the same provider instead of a dedicated OCR
  // service. It is the only hybrid that can be evaluated while Mistral is
  // held, and it is a fair test of the idea itself.
  //
  // Billed as TWO calls to OpenAI: Luna transcribes, Sol extracts. The prices
  // below are Sol's; `transcribePerMTok` carries Luna's, and `costMicros`
  // adds both.
  {
    provider: 'openai',
    name: 'Transcribe + GPT-6.2 Sol',
    id: 'hybrid-openai-sol',
    readModelId: 'gpt-6.2-sol',
    transcribeModelId: 'gpt-6-luna',
    transcribeInPerMTok: 0.1,
    transcribeOutPerMTok: 0.5,
    inPerMTok: 2,
    outPerMTok: 10,
  },
  // THE STRONGER PAIRING (§12.97). The cheapest transcriber cannot show what
  // the hybrid approach is capable of: if pass one misreads small print,
  // pass two inherits a transcript that is wrong rather than merely thin.
  // Sol transcribes and 6.2 Astra reads, so the two hybrids together answer
  // "is a transcript worth having?" at both ends of the price range.
  {
    provider: 'openai',
    name: 'Transcribe (Sol) + GPT-6.2 Astra',
    id: 'hybrid-openai-astra',
    readModelId: 'gpt-6.2-astra',
    transcribeModelId: 'gpt-6.2-sol',
    transcribeInPerMTok: 2,
    transcribeOutPerMTok: 10,
    inPerMTok: 8,
    outPerMTok: 40,
  },
] as const

export function modelById(id: string): ModelChoice | null {
  return MODELS.find((m) => m.id === id) ?? null
}

/** The id to put in a request body: the API's name for this model. */
export function apiModelId(model: ModelChoice): string {
  return model.readModelId ?? model.id
}

export function modelsOf(provider: ProviderId): ModelChoice[] {
  return MODELS.filter((m) => m.provider === provider)
}

/**
 * What one reading cost, in whole micros, rounded UP.
 *
 * THE ONE PLACE MONEY IS COMPUTED, for every provider. Rounded up so a reading
 * can never be recorded as costing less than it did, and clamped at zero so a
 * nonsensical usage cannot credit the ledger.
 *
 * The hybrid adds its page and its tokens, because it really is billed twice.
 */
export function costMicros(usage: ReadingUsage, model: ModelChoice): number {
  const tokens =
    (usage.inputTokens ?? 0) * (model.inPerMTok ?? 0) +
    (usage.outputTokens ?? 0) * (model.outPerMTok ?? 0)
  const pages = (usage.pages ?? 0) * (model.perPageMicros ?? 0)
  // A TWO-PASS HYBRID IS BILLED FOR BOTH PASSES. The transcription is a real
  // call with its own tokens at its own price; folding it into the reader's
  // price would understate what the run costs.
  const transcribe =
    (usage.transcribeInputTokens ?? 0) * (model.transcribeInPerMTok ?? 0) +
    (usage.transcribeOutputTokens ?? 0) * (model.transcribeOutPerMTok ?? 0)
  return Math.ceil(Math.max(tokens + pages + transcribe, 0))
}

/**
 * A deliberately generous reservation for one reading, written to the ledger
 * BEFORE the call and corrected to the real cost after (§12.89 item b).
 *
 * The input figure covers the largest image each provider will observe plus
 * the instructions and the schema; the output figure covers a long reading.
 * A reservation that is too small is the one that lets the ceiling be
 * exceeded; one that is too large only refuses slightly early.
 */
export const RESERVED_INPUT_TOKENS = 4_500
export const RESERVED_OUTPUT_TOKENS = 3_000

export function reservationMicros(model: ModelChoice): number {
  return costMicros(
    {
      inputTokens: model.inPerMTok === undefined ? 0 : RESERVED_INPUT_TOKENS,
      outputTokens: model.outPerMTok === undefined ? 0 : RESERVED_OUTPUT_TOKENS,
      pages: model.perPageMicros === undefined ? 0 : 1,
      transcribeInputTokens: model.transcribeInPerMTok === undefined ? 0 : RESERVED_INPUT_TOKENS,
      transcribeOutputTokens: model.transcribeOutPerMTok === undefined ? 0 : RESERVED_OUTPUT_TOKENS,
    },
    model,
  )
}

// --- the environment each provider reads ------------------------------------

/**
 * The variables Daali reads for one provider.
 *
 * TWO SWITCHES PER PROVIDER, AND BOTH MUST BE ON, exactly as Anthropic's are.
 * Selecting a provider is a technical setting a deployment or a copied `.env`
 * could flip; authorizing money is Daaliyah's act, and §12.94 keeps it hers
 * ("No paid call to any new provider until Daaliyah authorizes it"). So they
 * are different variables, and the authorization must be the word "yes".
 *
 * THE KEY'S VALUE IS NEVER READ. Only whether it is set.
 */
export type ProviderEnv = {
  /** Holds the API key. Its value is never read, logged or compared. */
  keyEnv: string
  /** Daaliyah's authorization for billable calls to THIS provider. */
  authEnv: string
}

export const PROVIDER_ENV: Record<ProviderId, ProviderEnv> = {
  anthropic: { keyEnv: 'ANTHROPIC_API_KEY', authEnv: 'DAALI_REAL_API_CALLS_AUTHORIZED' },
  gemini: { keyEnv: 'GEMINI_API_KEY', authEnv: 'DAALI_GEMINI_CALLS_AUTHORIZED' },
  openai: { keyEnv: 'OPENAI_API_KEY', authEnv: 'DAALI_OPENAI_CALLS_AUTHORIZED' },
  mistral: { keyEnv: 'MISTRAL_API_KEY', authEnv: 'DAALI_MISTRAL_CALLS_AUTHORIZED' },
  // The hybrid calls Mistral for the text and one chat model for the reading,
  // so BOTH providers' authorizations apply. `hybridAlsoNeeds` names the
  // second, and `liveReadiness` checks it.
  hybrid: { keyEnv: 'MISTRAL_API_KEY', authEnv: 'DAALI_MISTRAL_CALLS_AUTHORIZED' },
}

/**
 * Every provider one model actually bills.
 *
 * A HYBRID BILLS TWO COMPANIES, and "hybrid" is not one of them: the OCR half
 * is always Mistral, and the reading half is whichever chat model it names.
 * Authorizing one is not authorizing the other, so both are returned and both
 * are checked.
 */
export function providersBilledBy(model: ModelChoice): ProviderId[] {
  // A two-pass hybrid on one provider bills that provider twice, which is
  // still one provider.
  if (model.provider !== 'hybrid') return [model.provider]
  const reader: ProviderId = model.id.endsWith('sonnet') ? 'anthropic' : 'mistral'
  return reader === 'mistral' ? ['mistral'] : ['mistral', reader]
}

/**
 * A provider whose free tier is NOT safe for flyers, and why.
 *
 * GOOGLE'S UNPAID TIER TRAINS ON WHAT YOU SEND and allows human review of it.
 * Its own terms say so, and say "Do not submit sensitive, confidential, or
 * personal information to the Unpaid Services". A flyer carries a promoter's
 * name, telephone number and address, so the unpaid tier is not an option for
 * Daali at any price - the adapter refuses unless the account is marked paid.
 */
export const PAID_TIER_REQUIRED: Partial<Record<ProviderId, string>> = {
  gemini:
    "Google's unpaid tier uses submitted content to improve its products and allows human review, " +
    'and its terms say not to send personal information to it. Flyers carry names, telephone ' +
    'numbers and addresses. Set DAALI_GEMINI_PAID_TIER=yes once the project has an active billing ' +
    'account; Daali will not call Gemini otherwise.',
}

/** The variable that confirms a provider's account is on its paid tier. */
export const PAID_TIER_ENV: Partial<Record<ProviderId, string>> = {
  gemini: 'DAALI_GEMINI_PAID_TIER',
}

/**
 * A provider that is HELD: nothing may be sent to it at all, for any reason.
 *
 * MISTRAL IS HELD BY §12.96, in Daaliyah's words: "Hold all Mistral testing,
 * including synthetic flyers, until its privacy requirements are resolved."
 *
 * THIS IS STRONGER THAN "NOT AUTHORIZED", AND DELIBERATELY SO. An
 * authorization is a variable she sets when she is ready; a hold is a
 * decision that survives somebody setting that variable. Mistral's own
 * documentation does not say whether La Plateforme trains on API data by
 * default, and no opt-out mechanism appears on any official page - so until
 * that is answered, a synthetic flyer is as unsendable as a real one.
 *
 * THERE IS NO ENVIRONMENT VARIABLE THAT LIFTS THIS. Lifting it is a change to
 * this file, which means a commit, a diff and a reason - not a setting
 * somebody could flip by accident. It covers the OCR product, the chat models
 * and every hybrid that would send anything to Mistral.
 */
export const HELD_PROVIDERS: Partial<Record<ProviderId, string>> = {
  mistral:
    'Mistral is HELD by addendum §12.96 until its data-privacy requirements are resolved: ' +
    '"Hold all Mistral testing, including synthetic flyers." Its documentation does not state ' +
    'whether API data trains its models by default, and no opt-out mechanism appears on any ' +
    'official page. This covers Mistral OCR, the Mistral chat models and any hybrid that would ' +
    'send anything to Mistral. No environment variable lifts it.',
}
