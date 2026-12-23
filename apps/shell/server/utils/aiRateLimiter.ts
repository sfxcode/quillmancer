import { createRateLimiter } from './aiChat'

/** One limiter per server instance, shared by the chat route */
export const aiRateLimiter = createRateLimiter()
