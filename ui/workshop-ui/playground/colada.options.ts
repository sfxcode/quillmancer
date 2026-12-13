import type { PiniaColadaOptions } from '@pinia/colada'
import { workshopCachePersister } from '../src/persist'

// The workshop keeps its ideas in the query cache and persists that part in IndexedDB
export default {
  plugins: [workshopCachePersister()]
} satisfies PiniaColadaOptions
