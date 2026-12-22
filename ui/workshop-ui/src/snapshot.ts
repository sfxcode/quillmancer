// Snapshots (save points) of an idea: the whole idea at one moment plus a small summary for the list. Restoring
// writes the idea back onto the same record. Pure, no Nuxt.
import type { IdeaOptions, StoryIdea } from '@sfxcode/quillmancer-story-format'
import { normalizeIdea } from '@sfxcode/quillmancer-story-format'

export const SNAPSHOT_NAME_MAX = 80
// Automatic snapshots (taken before a restore) kept per idea; named ones are never removed automatically
export const AUTO_SNAPSHOT_MAX = 20

export interface SnapshotSummary {
  sessions: number
  levelFrom: number
  levelTo: number
  // Blocks with text
  blocks: number
  // Characters of text in all blocks
  characters: number
}

export interface IdeaSnapshot {
  id: string
  ideaId: string
  ideaTitle: string
  name?: string
  automatic: boolean
  summary: SnapshotSummary
  idea: StoryIdea
  createdAt: number
}

// What a store is given; it adds `id` and `createdAt`
export type NewSnapshot = Omit<IdeaSnapshot, 'id' | 'createdAt'>

export function snapshotName(name: unknown): string | undefined {
  if (typeof name !== 'string') return undefined
  return name.replace(/\s+/g, ' ').trim().slice(0, SNAPSHOT_NAME_MAX) || undefined
}

export function summarizeIdea(idea: StoryIdea): SnapshotSummary {
  const texts = idea.blocks.map(b => (b.text ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean)
  return {
    sessions: idea.sessions,
    levelFrom: idea.levelFrom,
    levelTo: idea.levelTo,
    blocks: texts.length,
    characters: texts.reduce((sum, t) => sum + t.length, 0)
  }
}

export function newSnapshot(idea: StoryIdea, options: { name?: unknown, automatic?: boolean } = {}): NewSnapshot {
  if (!idea.id) throw new Error('Idea without id')
  const name = snapshotName(options.name)
  return {
    ideaId: idea.id,
    ideaTitle: idea.title,
    ...(name ? { name } : {}),
    automatic: options.automatic === true,
    summary: summarizeIdea(idea),
    // A JSON round trip, not structuredClone: the idea often comes from Vue state, and structuredClone throws on reactive proxies
    idea: JSON.parse(JSON.stringify(idea)) as StoryIdea
  }
}

// The idea as it was at the snapshot, on the current record's id
export function ideaFromSnapshot(snapshot: Pick<IdeaSnapshot, 'idea'>, currentId: string, options?: IdeaOptions): StoryIdea {
  return { ...normalizeIdea(snapshot.idea, options), id: currentId }
}

export function newestSnapshotsFirst<T extends Pick<IdeaSnapshot, 'createdAt'>>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => b.createdAt - a.createdAt)
}

// The automatic snapshots beyond the newest `max`, to be removed
export function surplusAutomatic<T extends Pick<IdeaSnapshot, 'automatic' | 'createdAt'>>(list: readonly T[], max = AUTO_SNAPSHOT_MAX): T[] {
  return newestSnapshotsFirst(list.filter(s => s.automatic)).slice(max)
}
