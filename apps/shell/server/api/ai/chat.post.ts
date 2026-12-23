import { handleChat, maxBodyBytes } from '../../utils/aiChat'
import type { AiConfig } from '../../utils/aiChat'
import { aiRateLimiter } from '../../utils/aiRateLimiter'

// Reads the request body up to `cap` bytes; undefined when it is larger (the rest is not read)
async function readCapped(request: Request, cap: number): Promise<string | undefined> {
  const length = Number(request.headers.get('content-length'))
  if (Number.isFinite(length) && length > cap) return undefined
  if (!request.body) return ''
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > cap) {
      reader.cancel().catch(() => {})
      return undefined
    }
    chunks.push(value)
  }
  return new TextDecoder().decode(Buffer.concat(chunks))
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event).ai as AiConfig
  const request = toWebRequest(event)
  const headers = Object.fromEntries(request.headers.entries())
  const early = headers['content-type']?.toLowerCase().startsWith('application/json') === false
  const body = early ? '' : await readCapped(request, maxBodyBytes(config))
  const result = await handleChat(config, {
    method: event.method,
    headers,
    host: getRequestHost(event, { xForwardedHost: true }),
    ip: getRequestIP(event) ?? 'unknown',
    body: early ? '' : body,
    signal: event.node.req.socket ? abortOnClose(event) : undefined
  }, { limiter: aiRateLimiter })
  return new Response(result.body, { status: result.status, headers: result.headers })
})

// The client closing the connection before the response ended aborts the upstream call
function abortOnClose(event: Parameters<Parameters<typeof defineEventHandler>[0]>[0]): AbortSignal {
  const controller = new AbortController()
  event.node.res.on('close', () => controller.abort())
  return controller.signal
}
