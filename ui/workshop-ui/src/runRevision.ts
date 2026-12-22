// Revising a story by patch through an injected AI: the prompt carries only the focused items, the AI answers with a
// patch, the patch is applied and checked, and a wrong patch is sent back with its findings. Pure; no timers, no globals.
//
// The loop is a conversation: later rounds send a short correction that refers to the previous answer. A runner that
// keeps the conversation (the providers proof of concept does) works best; for a stateless function pass `stateless: true`
// and every later round repeats the first prompt and the previous answer.
import type { CorrectionLocale, CorrectionRound } from '@sfxcode/quillmancer-prompt-kit'
import { correctionLoop, patchCorrectionFor, revisePrompt } from '@sfxcode/quillmancer-prompt-kit'
import type { Finding, Locale, Loose, StoryDraft, StoryPatch, WorkshopRuleset } from '@sfxcode/quillmancer-story-format'
import { applyDraftPatch, findingText, readPatch, workshopStoryOptions } from '@sfxcode/quillmancer-story-format'
import { describePatch } from './describePatch'
import type { PatchChange } from './describePatch'
import type { PromptRunner } from './prompt'

// One thing to correct (error) or to know (hint)
export interface RevisionFinding {
  level: 'error' | 'hint'
  path: string
  text: string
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
}

export interface RunRevisionResult {
  // The patch applied without an error
  ok: boolean
  patch?: StoryPatch
  // The patched story when `ok`
  draft?: StoryDraft
  // What the patch changes, when `ok`
  diff?: PatchChange[]
  // Errors and hints of the last patch checked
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
  const { draft, locale = 'en', rulesets = [], stateless = false } = options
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
      const findings = [...readFindings, ...applied.findings.map(text)]
      // The rulesets' own checks of the patched story
      if (applied.draft) {
        for (const ruleset of rulesets) {
          const own = ruleset.checkStory?.(applied.draft, locale)
          if (!own) continue
          for (const line of own.lines) findings.push({ level: line.level === 'error' ? 'error' : 'hint', path: line.path, text: line.text })
          for (const name of own.names) findings.push({ level: 'error', path: name.path, text: `${name.input} (${name.label})` })
        }
      }
      const errors = findings.filter(f => f.level === 'error')
      const ok = !!applied.draft && !errors.length
      last = { patch: read.patch, ...(ok ? { draft: applied.draft } : {}), findings }
      return ok ? { ok: true, result: applied.draft!, findings: [] } : { ok: false, findings: errors }
    },
    buildCorrection: patchCorrectionFor,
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
