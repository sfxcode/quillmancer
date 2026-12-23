// Fresh copies of the fixture drafts for the patch tests.
import { readFileSync } from 'node:fs'
import type { Loose } from '../src'

const load = (p: string): Loose => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8')) as Loose
/** The small fixture draft. */
export const small = (): Loose => load('./fixtures/small-draft.json')
/** The full fixture draft. */
export const full = (): Loose => load('./fixtures/drafts/valid/full-campaign.json')
