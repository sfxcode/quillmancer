// Layers of a graph for a schematic map (a dungeon's rooms, a road network): nodes by their distance from the start
// nodes (breadth-first), and a place in rows and columns. No randomness; the order of the lists decides.

// Layer of each node: 0 for the start nodes, then breadth-first through `neighbours` (only to nodes in the list);
// nodes not reached go one layer below the deepest. Without start nodes the first node starts.
export function layersFrom(nodes: readonly string[], starts: readonly string[], neighbours: (node: string) => Iterable<string>): Map<string, number> {
  const layer = new Map<string, number>()
  if (!nodes.length) return layer
  const known = new Set(nodes)
  const first = starts.length ? starts : [nodes[0]!]
  for (const s of first) layer.set(s, 0)
  const queue = [...first]
  while (queue.length) {
    const node = queue.shift()!
    for (const next of neighbours(node)) {
      if (!known.has(next) || layer.has(next)) continue
      layer.set(next, layer.get(node)! + 1)
      queue.push(next)
    }
  }
  const deepest = Math.max(...layer.values())
  for (const node of nodes) if (!layer.has(node)) layer.set(node, deepest + 1)
  return layer
}

// Columns within each row in list order: the column of each item, how many rows are used and the widest row
export function placeInRows<T>(items: readonly T[], rowOf: (item: T) => number): { columns: number[], rows: number, width: number } {
  const used = new Map<number, number>()
  const columns = items.map((item) => {
    const row = rowOf(item)
    const column = used.get(row) ?? 0
    used.set(row, column + 1)
    return column
  })
  return { columns, rows: used.size, width: Math.max(0, ...used.values()) }
}
