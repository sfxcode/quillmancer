import { aiStatus } from '../../utils/aiChat'
import type { AiConfig } from '../../utils/aiChat'

export default defineEventHandler((event) => {
  const result = aiStatus(useRuntimeConfig(event).ai as AiConfig)
  return new Response(result.body as string, { status: result.status, headers: result.headers })
})
