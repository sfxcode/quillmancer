# @sfxcode/quillmancer-providers

Provider adapters that implement the prompt runner of `correctionLoop` (prompt-kit) with the standard `fetch`: OpenRouter,
Ollama and Anthropic. No SDKs, no runtime dependencies, no timers. All provider code lives here, never in the core.

> **Proof of concept.** It is `private` and has no stable API.

Each factory returns a runner `(prompt, ctx?: { round?, signal?, onPartial? }) => Promise<string>` that is a **conversation**: it keeps
the messages in its closure and appends the prompt and the answer only after a successful call (the correction prompts of
the loop refer to the previous answer and do not repeat it). `runner.history()` returns a copy, `runner.reset()` starts
over.

| Factory | Endpoint | Options |
|---|---|---|
| `createOpenRouterRunner` | `POST {baseUrl}/chat/completions` (default `https://openrouter.ai/api/v1`) | `apiKey`, `model`, `system?`, `baseUrl?`, `allowInsecureBaseUrl?`, `fetch?`, `headers?`, `secretHeaders?`, `temperature?`, `maxTokens?` (8192, clamped 256..16384), `jsonMode?`, `serviceTier?`, `extraBody?` |
| `createOllamaRunner` | `POST {baseUrl}/api/chat`, `stream: false` (NDJSON stream with `onPartial`) (default `http://localhost:11434`) | `model`, `system?`, `baseUrl?`, `fetch?`, `headers?`, `secretHeaders?`, `options?` |
| `createAnthropicRunner` | `POST {baseUrl}/v1/messages` (default `https://api.anthropic.com`) | `apiKey`, `model`, `system?`, `baseUrl?`, `allowInsecureBaseUrl?`, `fetch?`, `headers?`, `secretHeaders?`, `maxTokens?` (8192), `version?` (`2023-06-01`) |

`headers` are extra request headers, merged after the defaults and never logged. Error excerpts lose the key (as is, without
a `Bearer ` prefix and URL-encoded) and the values of secret headers: by default those whose name matches
`authorization|api[-_]?key|token|secret|cookie|auth|session|pass(word)?|credential`, plus the names in `secretHeaders`
(additional, case-insensitive exact names; they extend the default, they do not replace it). Harmless values such as
`anthropic-dangerous-direct-browser-access: 'true'` stay readable.
`baseUrl` must be an http(s) URL without credentials, query or fragment (a `TypeError` at factory time); the path is
appended to its pathname. The OpenRouter and Anthropic factories send a key, so their `baseUrl` must be https unless the host
is `localhost`, `127.0.0.1` or `[::1]` (a `TypeError` at factory time); `allowInsecureBaseUrl: true` opts out for a trusted
local proxy. Ollama sends no key and is exempt.
The rule is exported as pure helpers, so apps do not copy it: `parseBaseUrl(raw)` (the `URL`, or `undefined` unless http(s) with a
host and no credentials, query or fragment), `isLocalHost(hostname)` (exactly `localhost`, `127.0.0.1`, `[::1]` as in
`URL.hostname`; `localhost.`, `127.0.0.2` and `[::ffff:127.0.0.1]` are not local) and `requireSecureBaseUrl(provider, url, allowInsecure?)`.
`model` is always required: there is no default, the caller decides. An empty `apiKey` or `model` throws a `TypeError`.
A non-2xx answer, a body that is not JSON or a body without answer text throws a `ProviderError` (`provider`, `status`,
`body` excerpt, `kind`). The key and the request headers never appear in it. An abort rejects with the `AbortError` of `fetch`.

## OpenRouter specifics
- Default headers `X-Title: Quillmancer` and `HTTP-Referer: https://github.com/sfxcode/quillmancer` (exported as
  `OPENROUTER_DEFAULT_HEADERS`). The `headers` option merges after them and wins, compared case-insensitively. They never hold a key.
- `jsonMode: true` adds `response_format: { type: 'json_object' }`. `serviceTier` (`'flex'`, `'priority'`, `'ultrafast'`) adds
  `service_tier`; any other value is ignored.
- `extraBody` is merged into the request body for fields such as `models`, `provider`, `reasoning` and `plugins`. It cannot
  override `model`, `messages` or `stream`; those always come from the runner.
- `maxTokens` defaults to 8192 and a given value is clamped to 256..16384.
- A key used in a browser is visible to the page and to anyone who opens the dev tools. Set a per-key credit limit at
  OpenRouter: that limit is the hard cost cap, nothing in this package replaces it.

## Error kinds
`ProviderError.kind` (type `ProviderErrorKind`, all three adapters) is derived from the HTTP status: `auth` (401, 403),
`credit` (402), `rate` (408, 429), `server` (500 and above), otherwise `other`. Errors that are not an HTTP status (bad stream,
limits, unusable body) are `other`. The `body` excerpt stays redacted and bounded; for an OpenRouter body `{ error: { code, message } }`
it holds the `message`.

## Streaming
Pass `ctx.onPartial(textSoFar)` and the runner streams (fetch and `ReadableStream`, no SDK): server-sent events for
OpenRouter and Anthropic, NDJSON for Ollama. `onPartial` is called after every text delta with the whole text so far; the
returned string is the same as the plain call would return. Without `onPartial` nothing changes (one plain request). A
stream that reports an error, holds a line that is not JSON or ends before the provider's end marker (`[DONE]`/finish
reason, `message_stop`, `done: true`) rejects with a `ProviderError` and keeps no history; an abort rejects with the
`AbortError` and keeps none either. The same redaction and https rules apply.

- The reader stops at the end marker and cancels the body; it does not wait for the server to close the connection.
- Limits: a single line of 1 MiB and an answer of 16 MiB (`MAX_STREAM_LINE`, `MAX_STREAM_ANSWER`, in characters); more is a `ProviderError` and keeps no history.
- An empty answer is valid on both paths: the plain path (`''` as answer text) and a stream that ends properly without a text delta return `''` and record it in the history.
- A proxy that ignores `stream: true` and answers with `Content-Type: application/json` is handled as a plain response; `onPartial` is then called once with the final text. Any other content type (or none) is read as a stream.

## With correctionLoop
```ts
import { correctionLoop } from '@sfxcode/quillmancer-prompt-kit'
import { checkDraft, readDraft } from '@sfxcode/quillmancer-story-format'
import { createAnthropicRunner } from '@sfxcode/quillmancer-providers'

const run = createAnthropicRunner({ apiKey, model: 'claude-sonnet-5-5', system: 'You write story drafts as JSON.' })

const result = await correctionLoop({
  prompt,
  run,
  signal,
  evaluate: (answer) => {
    const read = readDraft(answer)
    if (!read.data) return { ok: false, findings: read.findings, truncated: read.truncated }
    const checked = checkDraft(read.data)
    const errors = checked.findings.filter(f => f.level === 'error')
    return errors.length || !checked.draft ? { ok: false, findings: errors } : { ok: true, result: checked.draft, findings: [] }
  }
})
```
Call `run.reset()` before starting a new, unrelated conversation. In tests pass `fetch` to inject a fake.

## Security
- A key in browser code is visible to every visitor. For anything but a private experiment put a proxy in between and
  point `baseUrl` at it (the proxy holds the key).
- From a browser Anthropic needs `headers: { 'anthropic-dangerous-direct-browser-access': 'true' }` (the runner does not
  add it for you). Ollama needs `OLLAMA_ORIGINS` set to the page's origin (for example `OLLAMA_ORIGINS=http://localhost:3000 ollama serve`).
- The runners never log; errors carry a short body excerpt with the key removed, but the response body of a provider is
  still data you should not show blindly.
- This is a proof of concept: no retries, no rate limiting.
