// Strict structured-output modes (see `storySchema({ strict: true })`) make a model write every key, with `null` for the
// ones it has nothing to say for. The format knows no `null`: a key is there or it is missing. So a `null` object value
// is read as missing, at any depth (also inside `fields`). Items of a list are not touched: a `null` in a list is
// still a wrong item for the checker to report.

/** Copy of the value without the object keys that hold `null`, at any depth. Never throws; other values are returned as they are. */
export function stripNulls<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripNulls) as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== null).map(([k, v]) => [k, stripNulls(v)])) as T
  }
  return value
}
