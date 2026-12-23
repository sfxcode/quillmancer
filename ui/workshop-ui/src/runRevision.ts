// Revising a story by patch through an injected AI: the prompt carries only the focused items, the AI answers with a
// patch, the patch is applied and checked, and a wrong patch is sent back with its findings. Pure; no timers, no globals.
//
// The loop is a conversation: later rounds send a short correction that refers to the previous answer. A runner that
// keeps the conversation (the providers proof of concept does) works best; for a stateless function pass `stateless: true`
// and every later round repeats the first prompt and the previous answer.
import type { CorrectionLocale, CorrectionRound } from '@sfxcode/quillmancer-prompt-kit'
import { correctionLoop, patchCorrectionForLocale, revisePrompt } from '@sfxcode/quillmancer-prompt-kit'
import type { Finding, Locale, Loose, StoryDraft, StoryPatch, WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import { applyDraftPatch, checkDraft, diffDrafts, findingText, readPatch, workshopStoryOptions } from '@sfxcode/quillmancer-story-format'
import { describePatch } from './describePatch'
import type { PatchChange } from './describePatch'
import type { PromptRunner } from './prompt'
import { joinAnswer, resetRunner } from './runner'
import { workshopText } from './locales'

// One thing to correct (error) or to know (hint)
export interface RevisionFinding {
  level: 'error' | 'hint'
  path: string
  text: string
  // An error the story already had before the patch: it does not fail the patch and is not sent to the AI
  preexisting?: boolean
}

export type RevisionRound = CorrectionRound<{ path: string, text: string }> & { ok: boolean }

export interface RunRevisionOptions {
  draft: StoryDraft
  // What to change, in the user's words
  request: string
  // Refs the change is about (`npc:priest`, `enc:ambush`, `session:2`); without any the whole draft is sent
  focus?: readonly string[]
  runner: PromptRunner
  // Checks of the patched story (the format's and the rulesets' own)
  rulesets?: readonly WorkshopRuleset[]
  locale?: Locale
  // The most AI calls, default 3
  maxRounds?: number
  signal?: AbortSignal
  onRound?: (round: RevisionRound) => void
  // No free-form `set` values (structured outputs)
  strict?: boolean
  // The runner forgets earlier rounds: repeat the first prompt and the previous answer in every later round
  stateless?: boolean
  // Keep the runner's earlier conversation. By default a runner with a `reset` function is reset before the first round:
  // the loop itself is one conversation, each run starts fresh
  keepConversation?: boolean
}

export interface RunRevisionResult {
  // The patch changes something and applied without a new error (errors the story already had do not count)
  ok: boolean
  patch?: StoryPatch
  // The patched story when `ok`
  draft?: StoryDraft
  // What the patch changes, when `ok`
  diff?: PatchChange[]
  // Errors and hints of the last patch checked; errors that were already in the story are flagged `preexisting`
  findings: RevisionFinding[]
  answer: string
  rounds: CorrectionRound<{ path: string, text: string }>[]
  reason: 'valid' | 'maxRounds' | 'aborted' | 'error'
  error?: unknown
}

const isObject = (v: unknown): v is Loose => !!v && typeof v === 'object' && !Array.isArray(v)

// Every ref of a draft: entries, encounters, sessions
export function draftRefs(draft: StoryDraft | Loose): string[] {
  const refs: string[] = []
  for (const list of ['entries', 'encounters'] as const) {
    for (const item of Array.isArray(draft[list]) ? draft[list] as unknown[] : []) if (isObject(item) && typeof item.ref === 'string') refs.push(item.ref)
  }
  for (const item of Array.isArray(draft.sessions) ? draft.sessions as unknown[] : []) if (isObject(item) && Number.isInteger(item.number)) refs.push(`session:${item.number}`)
  return refs
}

// The draft as compact JSON: the campaign header and the focused items; the whole draft without a focus
export function draftExcerpt(draft: StoryDraft | Loose, focus: readonly string[] = []): string {
  if (!focus.length) return JSON.stringify(draft)
  const wanted = new Set(focus)
  const pick = (list: unknown, key: (item: Loose) => string | undefined) =>
    (Array.isArray(list) ? list : []).filter(item => isObject(item) && wanted.has(key(item) ?? ''))
  return JSON.stringify({
    campaign: draft.campaign,
    entries: pick(draft.entries, i => typeof i.ref === 'string' ? i.ref : undefined),
    encounters: pick(draft.encounters, i => typeof i.ref === 'string' ? i.ref : undefined),
    sessions: pick(draft.sessions, i => Number.isInteger(i.number) ? `session:${i.number}` : undefined)
  })
}

export async function runRevision(options: RunRevisionOptions): Promise<RunRevisionResult> {
  const { locale = 'en', rulesets = [], stateless = false } = options
  // One plain JSON copy: a reactive draft (a Proxy) never reaches a clone or a comparison during the run
  const draft: StoryDraft = JSON.parse(JSON.stringify(options.draft))
  const checkOptions = workshopStoryOptions(rulesets).check
  const prompt = revisePrompt({
    request: options.request,
    draft: draftExcerpt(draft, options.focus),
    refs: draftRefs(draft),
    focus: options.focus,
    strict: options.strict,
    locale: locale as CorrectionLocale
  })
  const text = (f: Finding) => ({ level: f.level, path: f.path, text: findingText(f, locale) })
  const failed = resetRunner(options.runner, options.keepConversation)
  if (failed) return { ok: false, findings: [], answer: '', rounds: [], reason: 'error', error: failed.error }
  // The rulesets' own checks of a story
  const ownFindings = (story: StoryDraft): RevisionFinding[] => {
    const out: RevisionFinding[] = []
    for (const ruleset of rulesets) {
      const own = ruleset.checkStory?.(story, locale)
      if (!own) continue
      for (const line of own.lines) out.push({ level: line.level === 'error' ? 'error' : 'hint', path: line.path, text: line.text })
      for (const name of own.names) out.push({ level: 'error', path: name.path, text: `${name.input} (${name.label})` })
    }
    return out
  }
  // The errors the story has before any patch. The leading `entries[i]` of a finding's path is rewritten to the item's
  // stable identity (its ref, the session number, else its content) in the draft the finding belongs to, so a path that
  // shifts when the patch adds or removes items still matches. An error of the patched story is pre-existing when the
  // baseline has an unused error with the same normalised path and text; every baseline error is used at most once.
  const normalise = (story: StoryDraft | Loose, f: RevisionFinding): string => {
    const m = /^(entries|encounters|sessions)\[(\d+)\]/.exec(f.path)
    if (!m) return f.path
    const list = (story as Loose)[m[1]!]
    const item = Array.isArray(list) ? list[Number(m[2])] as unknown : undefined
    let id: string
    if (!isObject(item)) id = `#${m[2]}`
    else if (m[1] === 'sessions' && Number.isInteger(item.number)) id = `:${item.number}`
    else if (typeof item.ref === 'string' && item.ref) id = `:${item.ref}`
    else id = `#${JSON.stringify(item)}`
    return `${m[1]}{${id}}${f.path.slice(m[0].length)}`
  }
  const baseline = [...checkDraft(draft as Loose, checkOptions).findings.map(text), ...ownFindings(draft)]
    .filter(f => f.level === 'error').map(f => ({ key: normalise(draft, f), text: f.text }))
  const markPreexisting = (findings: RevisionFinding[], story: StoryDraft | Loose): RevisionFinding[] => {
    const unused = [...baseline]
    const old = new Set<RevisionFinding>()
    for (const f of findings) {
      if (f.level !== 'error') continue
      const key = normalise(story, f)
      const i = unused.findIndex(b => b.key === key && b.text === f.text)
      if (i < 0) continue
      unused.splice(i, 1)
      old.add(f)
    }
    return findings.map(f => old.has(f) ? { ...f, preexisting: true } : f)
  }
  let last: { patch?: StoryPatch, draft?: StoryDraft, findings: RevisionFinding[] } = { findings: [] }
  let previous = ''

  const loop = await correctionLoop<StoryDraft, { path: string, text: string }>({
    prompt,
    run: (text, ctx) => {
      const send = stateless && ctx.round > 1 ? `${prompt}\n\n## Your previous answer\n${previous}\n\n${text}` : text
      return options.runner(send, ctx).then((answer) => {
        previous = answer
        return answer
      })
    },
    evaluate: (answer) => {
      const read = readPatch(answer)
      const readFindings = read.findings.map(text)
      if (!read.patch) {
        last = { findings: readFindings }
        return { ok: false, findings: readFindings.filter(f => f.level === 'error'), truncated: read.truncated }
      }
      const applied = applyDraftPatch(draft, read.patch, checkOptions)
      let findings: RevisionFinding[] = [...readFindings, ...applied.findings.map(text)]
      if (applied.draft) {
        if (diffDrafts(draft, applied.draft).ops.length === 0) findings.push({ level: 'error', path: 'ops', text: workshopText('revise.noChanges', locale) })
        findings.push(...ownFindings(applied.draft))
      }
      findings = markPreexisting(findings, applied.draft ?? draft)
      const errors = findings.filter(f => f.level === 'error' && !f.preexisting)
      const ok = !!applied.draft && !errors.length
      last = { patch: read.patch, ...(ok ? { draft: applied.draft } : {}), findings }
      return ok ? { ok: true, result: applied.draft!, findings: [] } : { ok: false, findings: errors }
    },
    buildCorrection: patchCorrectionForLocale(locale === 'de' ? 'de' : 'en'),
    join: joinAnswer,
    maxRounds: options.maxRounds,
    signal: options.signal,
    onRound: options.onRound
  })

  return {
    ok: loop.ok,
    ...(loop.ok && last.patch ? { patch: last.patch, draft: loop.result, diff: describePatch(draft, last.patch) } : {}),
    findings: last.findings,
    answer: loop.answer,
    rounds: loop.rounds,
    reason: loop.reason,
    ...(loop.reason === 'error' ? { error: loop.error } : {})
  }
}
