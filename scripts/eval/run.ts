// Prompt evaluation: how often does a model answer the workshop prompt with a usable story, and what does it take?
//
//   pnpm eval                                   plan only: lists the calls, sends nothing
//   pnpm eval --yes --model claude-sonnet-5-5   runs them (needs ANTHROPIC_API_KEY; the calls cost money)
//   pnpm eval --score fixtures/model-answers/claude-sonnet-5-5 --rulesets srd
//                                               scores saved answers, no model call
//   pnpm eval --report evals/results/run.json   prints the table of a finished run again
//
// Options: --rulesets neutral,srd,oracles  --locales en,de  --variants default,english-format  --repeat 3
//          --max-rounds 3  --model <id>  --out <file>
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { parseArgs } from 'node:util'
import type { Locale } from '@sfxcode/quillmancer-story-format'
import { readWorkshopAnswer } from '../../ui/workshop-ui/src/answer.ts'
import { buildCases, RULESETS, VARIANTS } from './cases.ts'
import { runCase, summarize, summaryTable } from './core.ts'
import type { CaseResult, Message, Provider } from './core.ts'

const { values } = parseArgs({
  options: {
    'rulesets': { type: 'string', default: 'neutral,srd' },
    'locales': { type: 'string', default: 'en,de' },
    'variants': { type: 'string', default: 'default' },
    'repeat': { type: 'string', default: '1' },
    'max-rounds': { type: 'string', default: '3' },
    'model': { type: 'string', default: 'claude-sonnet-5-5' },
    'out': { type: 'string' },
    'score': { type: 'string' },
    'report': { type: 'string' },
    'yes': { type: 'boolean', default: false }
  }
})
const list = (text: string) => text.split(',').map(s => s.trim()).filter(Boolean)

function anthropic(model: string): Provider {
  const key = process.env.ANTHROPIC_API_KEY
  if (!key) throw new Error('set ANTHROPIC_API_KEY to run against the API')
  return {
    name: model,
    async send(messages: Message[]) {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model, max_tokens: 16000, messages })
      })
      if (!response.ok) throw new Error(`API ${response.status}: ${(await response.text()).slice(0, 300)}`)
      const body = await response.json() as { content: Array<{ type: string, text?: string }>, usage?: { input_tokens: number, output_tokens: number } }
      return { text: body.content.filter(c => c.type === 'text').map(c => c.text).join(''), inputTokens: body.usage?.input_tokens, outputTokens: body.usage?.output_tokens }
    }
  }
}

if (values.report) {
  const results = JSON.parse(readFileSync(values.report, 'utf8')) as CaseResult[]
  console.log(summaryTable(summarize(results)))
} else if (values.score) {
  // Saved answers of a model: `<name>.txt`, `<name>-r2.txt` are corrections and are skipped
  const rulesets = RULESETS[list(values.rulesets!)[0]!]!()
  const locale = (list(values.locales!)[0] ?? 'en') as Locale
  const files = readdirSync(values.score).filter(f => f.endsWith('.txt') && !/-r\d+\.txt$/.test(f)).sort()
  const rows = files.map((file) => {
    const answer = readWorkshopAnswer(readFileSync(join(values.score!, file), 'utf8'), rulesets, locale)
    return `| ${basename(file, '.txt')} | ${answer.draft ? 'yes' : 'no'} | ${answer.errors} | ${answer.hints} | ${answer.truncated ? 'yes' : ''} |`
  })
  console.log(['| answer | usable | errors | hints | cut off |', '| --- | --- | --- | --- | --- |', ...rows].join('\n'))
} else {
  const variants = list(values.variants!)
  for (const v of variants) if (!VARIANTS[v]) throw new Error(`unknown variant: ${v} (known: ${Object.keys(VARIANTS).join(', ')})`)
  const cases = buildCases({ rulesets: list(values.rulesets!), locales: list(values.locales!) as Locale[], variants })
  const repeat = Number(values.repeat)
  const planned = cases.flatMap(c => Array.from({ length: repeat }, () => c))
  const maxRounds = Number(values['max-rounds'])
  console.log(`${planned.length} runs (${cases.length} prompts x ${repeat}), up to ${maxRounds} calls each, model ${values.model}`)
  for (const c of cases) console.log(`  ${c.id} [${c.variant}] prompt ${c.prompt.length} characters`)
  if (!values.yes) {
    console.log('\nPlan only. Add --yes to send these to the API (ANTHROPIC_API_KEY, costs money).')
  } else {
    const provider = anthropic(values.model!)
    const results: CaseResult[] = []
    for (const [index, item] of planned.entries()) {
      const result = await runCase(provider, item, { maxRounds })
      results.push(result)
      console.log(`${index + 1}/${planned.length} ${item.id} [${item.variant}] ${result.passed ? (result.passedFirstTry ? 'ok first try' : `ok after ${result.rounds} calls`) : (result.failure ?? 'not usable')}`)
    }
    const out = values.out ?? join('evals', 'results', `${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
    mkdirSync(join(out, '..'), { recursive: true })
    writeFileSync(out, JSON.stringify(results, null, 1))
    console.log(`\n${summaryTable(summarize(results))}\n\nsaved ${out}`)
  }
}
