// Strings of the AI page and the status chip (the rest of the shell is English only)
export const en = {
  nav: 'AI',
  chipOn: 'AI: {provider} · {model}',
  chipOff: 'AI off',
  title: 'AI provider',
  intro: 'Let the workshop run the prompt and revise the story itself. This is optional: with "Off" you copy the prompt and paste the answer as before.',
  serverOn: 'An AI server is available.',
  serverOff: 'No AI server is available.',
  serverOffHint: 'A static build has no server, so it cannot call an AI. To enable it, run the app with a server (nuxt dev, or a node build) and set these environment variables, then read the section "Using an AI provider in the demos" in the README of the shell.',
  checking: 'Checking the server ...',
  provider: 'Provider',
  off: 'Off',
  notConfigured: 'not configured on the server',
  model: 'Model',
  newConversation: 'New conversation',
  conversationCleared: 'Conversation cleared.',
  testConnection: 'Test connection',
  testing: 'Testing ...',
  testOk: 'The connection works.',
  keysNote: 'The API keys live only on the server. This page and the browser never see or store a key; only your choice of provider and model is kept in this browser.',
  envNames: 'Environment variables',
  error: {
    'auth': 'The server\'s key was rejected.',
    'credit': 'The account behind the server\'s key has no credit left.',
    'rate': 'The provider is rate limiting requests. Try again in a moment.',
    'server': 'The provider had a problem. Try again later.',
    'other': 'The request failed.',
    'bad-request': 'The server did not accept the request.',
    'too-large': 'The prompt is too large for the server.',
    'unconfigured': 'This provider is not configured on the server.',
    'unreachable': 'The AI server could not be reached.'
  }
}
export type AiStrings = typeof en
