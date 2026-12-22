// Revising a draft by patch: a pure prompt that asks for a PATCH instead of the whole draft, and the correction wording
// for a patch conversation. The patch format is described as text (`DEFAULT_PATCH_SPEC`); the checker and the format's
// package stay outside the kit. The caller injects anything dynamic (the draft excerpt, the refs, an own spec text).
import { asError } from './findings'
import type { CorrectionLocale, CorrectionTexts } from './locales'
import { CORRECTION_TEXTS } from './locales'
import { bullets, joinBlocks, section } from './sections'

/** The patch format in compact text (format id `quillmancer/story-patch`, version 1). Replace it with `ReviseOptions.patchSpec`. */
export const DEFAULT_PATCH_SPEC = [
  'A patch is one JSON object: {"format": "quillmancer/story-patch", "version": 1, "ops": [ ... ]}. The operations run in order.',
  'An item is addressed by its ref: an entry `type:key` (`npc:priest`), an encounter `enc:key`, a session `session:<number>`.',
  bullets([
    '`{"op": "add", "entry": {...}, "after": "ref"}` inserts a whole new item after `after` (`"first": true` instead inserts it at the start; without both it goes to the end).',
    '`{"op": "remove", "ref": "..."}` removes an item.',
    '`{"op": "replace", "ref": "...", "entry": {...}}` replaces a whole item in place.',
    '`{"op": "set", "ref": "...", "path": ["rooms", "2", "readAloud"], "value": ...}` writes the value at the path inside an item.',
    '`{"op": "unset", "ref": "...", "path": ["summary"]}` deletes a key, or the item at a list index.',
    '`{"op": "campaign", "set": {...}, "unset": ["key"]}` writes or deletes top-level `campaign` keys.'
  ]),
  'A path is a list of names; list indexes are strings counting from 0 (`"2"`). Every step but the last must exist. `set` on a list index must hit an existing item; to append, replace the list or the entry.',
  'Example: {"format": "quillmancer/story-patch", "version": 1, "ops": [{"op": "set", "ref": "npc:priest", "path": ["summary"], "value": "A tired priest."}, {"op": "unset", "ref": "npc:priest", "path": ["secret"]}]}'
].join('\n')

const STRICT_NOTE = 'Strict mode: the output schema forbids free-form values in `set`. `set.value` may only be a string, a whole number, a boolean or a list of strings. Any structured value (an object, a list of objects) must go through `replace` or `add` with the whole entry.'

/** Options of `revisePrompt`. */
export interface ReviseOptions {
  /** What to change, in the user's words */
  request: string
  /** The current draft or the excerpt of it, as an opaque string. Send the whole draft, or only the focused entries (plus `refs`): that saves tokens. */
  draft?: string
  /** The valid refs of the draft, so the model does not invent any */
  refs?: readonly string[]
  /** The refs the change is about; the model should touch only these (and what the change breaks) */
  focus?: readonly string[]
  /** Own text for the patch format; replaces `DEFAULT_PATCH_SPEC` */
  patchSpec?: string
  /** Add the strict-mode note: no free-form `set` values, structured values go through `replace` */
  strict?: boolean
  /** Language of new text (default 'en'); the instructions stay English. Own `CorrectionTexts` are accepted. */
  locale?: CorrectionLocale | CorrectionTexts
  /** Extra block appended at the end, e.g. ruleset hints; empty drops out */
  extra?: string
}

const texts = (locale: CorrectionLocale | CorrectionTexts) => typeof locale === 'string' ? CORRECTION_TEXTS[locale] : locale

/**
 * The prompt that asks an AI to revise a campaign draft by answering with a patch instead of the whole draft. Sections:
 * Task (the request), Current draft (when `draft` is given), Focus, Valid refs, Patch format (`patchSpec` or the default,
 * plus the strict note when `strict`), Rules, then `extra`. Empty parts drop out.
 */
export function revisePrompt(options: ReviseOptions): string {
  const { request, draft, refs, focus, patchSpec, strict = false, locale = 'en', extra } = options
  const language = texts(locale).patch?.language
  return joinBlocks([
    section('Task', ['Revise the campaign draft as requested by answering with a PATCH, not with the whole draft.', '', request.trim()]),
    draft && section('Current draft', draft),
    focus?.length ? section('Focus', ['The change concerns only these items:', bullets(focus.map(r => `\`${r}\``))]) : '',
    refs?.length ? section('Valid refs', ['Use only these refs, do not invent others:', refs.map(r => `\`${r}\``).join(', ')]) : '',
    section('Patch format', [patchSpec?.trim() || DEFAULT_PATCH_SPEC, strict && STRICT_NOTE]),
    section('Rules', bullets([
      'Answer with ONE JSON object only: the patch. No prose before or after it and no code fences.',
      'Use `set` and `unset` for small edits and `replace` for large ones.',
      'Do not rewrite entries the change does not touch.',
      'Never use null as a value; use `unset` to remove a key.',
      'Keep existing refs unless the request is to rename; a renamed ref breaks everything that points to it.',
      'Keep mentions `@[type:key]` valid.',
      'Update the links, parents, rumors and mentions that your change would break.',
      language
    ])),
    extra
  ])
}

/**
 * The correction for a patch conversation: asks the model to fix its PATCH (not to resend a draft) and lists the findings
 * compactly; for a cut-off answer it asks to continue the same JSON object. Findings may be strings, objects with `text`
 * (or `message`) and an optional `path`, or anything else (stringified). Never empty.
 */
export function patchCorrection(args: { findings: readonly unknown[], truncated: boolean, locale?: CorrectionLocale | CorrectionTexts }): string {
  const t = texts(args.locale ?? 'en').patch ?? CORRECTION_TEXTS.en.patch!
  if (args.truncated) return t.truncated
  const lines = args.findings.map(asError).map(e => `- ${e.path ? `\`${e.path}\`: ` : ''}${e.text}`)
  return joinBlocks([t.intro, lines.join('\n')])
}

/** Ready for `correctionLoop`'s `buildCorrection`: `patchCorrection` in English, taking `{ answer, findings, round, truncated }`. */
export function patchCorrectionFor(args: { answer: string, findings: readonly unknown[], round: number, truncated: boolean }): string {
  return patchCorrection({ findings: args.findings, truncated: args.truncated })
}

/**
 * Like `patchCorrectionFor` in another language: returns a function with the `buildCorrection` signature that words the
 * patch correction with the given locale (`'en'`, `'de'` or own `CorrectionTexts`). `patchCorrectionFor` stays English.
 */
export function patchCorrectionForLocale(locale: CorrectionLocale | CorrectionTexts): (args: { answer: string, findings: readonly unknown[], round: number, truncated: boolean }) => string {
  return args => patchCorrection({ findings: args.findings, truncated: args.truncated, locale })
}
