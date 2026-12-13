import type { PiniaColadaOptions } from '@pinia/colada'
import { workshopCachePersister } from '@sfxcode/rpg-ai-workshop-ui/persist'

// The workshop keeps its ideas in the query cache and persists that part in IndexedDB
export default {
  plugins: [workshopCachePersister({ database: 'rpg-ai-demo-fantasy' })]
} satisfies PiniaColadaOptions
