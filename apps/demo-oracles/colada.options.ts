import type { PiniaColadaOptions } from '@pinia/colada'
import { workshopCachePersister } from '@sfxcode/quillmancer-workshop-ui/persist'

// The workshop keeps its ideas in the query cache and persists that part in IndexedDB
export default {
  plugins: [workshopCachePersister({ database: 'quillmancer-demo-oracles' })]
} satisfies PiniaColadaOptions
