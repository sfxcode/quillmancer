import { beforeEach, describe, expect, it, vi } from 'vitest'

// The closing-connection race cannot be reproduced with fake-indexeddb, so `openDB` is replaced: each call hands out a
// scripted connection
type Options = { blocking?: () => void, terminated?: () => void }
const mocks = vi.hoisted(() => ({ openDB: vi.fn(), deleteDB: vi.fn() }))
vi.mock('idb', () => ({ openDB: mocks.openDB, deleteDB: mocks.deleteDB }))

const { createWorkshopIdbStorage } = await import('../src/persist')

const closing = () => new DOMException('closing', 'InvalidStateError')
const quota = () => new DOMException('full', 'QuotaExceededError')

function connection(failure?: () => Error) {
  const fail = () => (failure ? Promise.reject(failure()) : undefined)
  return {
    get: vi.fn(() => fail() ?? Promise.resolve('value')),
    put: vi.fn(() => fail() ?? Promise.resolve('k')),
    delete: vi.fn(() => fail() ?? Promise.resolve()),
    close: vi.fn()
  }
}

let options: Options[]
const script = (...dbs: ReturnType<typeof connection>[]) => {
  let index = 0
  mocks.openDB.mockImplementation((_name: string, _version: number, opts: Options) => {
    options.push(opts)
    return Promise.resolve(dbs[Math.min(index++, dbs.length - 1)])
  })
}
let counter = 0
const fresh = () => createWorkshopIdbStorage(`retry-test-${counter++}`)

beforeEach(() => {
  vi.stubGlobal('indexedDB', {})
  mocks.openDB.mockReset()
  options = []
})

describe('a connection that is closing', () => {
  it('reopens once and succeeds for getItem, setItem and removeItem', async () => {
    for (const run of [
      (s: ReturnType<typeof fresh>) => s.getItem('k'),
      (s: ReturnType<typeof fresh>) => s.setItem('k', 'v'),
      (s: ReturnType<typeof fresh>) => s.removeItem!('k')
    ]) {
      mocks.openDB.mockReset()
      options = []
      const broken = connection(closing)
      const healthy = connection()
      script(broken, healthy)
      const storage = fresh()
      await run(storage)
      expect(mocks.openDB).toHaveBeenCalledTimes(2)
      const used = [broken.get, broken.put, broken.delete].reduce((n, f) => n + f.mock.calls.length, 0)
      const retried = [healthy.get, healthy.put, healthy.delete].reduce((n, f) => n + f.mock.calls.length, 0)
      expect([used, retried]).toEqual([1, 1])
      // The new connection is cached: a further call does not open again
      await run(storage)
      expect(mocks.openDB).toHaveBeenCalledTimes(2)
    }
  })

  it('returns the value read on the second connection', async () => {
    script(connection(closing), connection())
    expect(await fresh().getItem('k')).toBe('value')
  })

  it('does not retry a second InvalidStateError', async () => {
    script(connection(closing), connection(closing), connection())
    await expect(fresh().getItem('k')).rejects.toMatchObject({ name: 'InvalidStateError' })
    expect(mocks.openDB).toHaveBeenCalledTimes(2)
  })

  it('does not retry another error', async () => {
    script(connection(quota), connection())
    await expect(fresh().setItem('k', 'v')).rejects.toMatchObject({ name: 'QuotaExceededError' })
    expect(mocks.openDB).toHaveBeenCalledTimes(1)
  })
})

describe('the blocking handler', () => {
  it('closes the connection and drops it so that the next call reopens', async () => {
    const first = connection()
    const second = connection()
    script(first, second)
    const storage = fresh()
    await storage.getItem('k')
    options[0].blocking!()
    await Promise.resolve()
    await Promise.resolve()
    expect(first.close).toHaveBeenCalledTimes(1)
    await storage.getItem('k')
    expect(mocks.openDB).toHaveBeenCalledTimes(2)
    expect(second.get).toHaveBeenCalledTimes(1)
  })

  it('drops a terminated connection without closing it', async () => {
    const first = connection()
    script(first, connection())
    const storage = fresh()
    await storage.getItem('k')
    options[0].terminated!()
    await storage.getItem('k')
    expect(mocks.openDB).toHaveBeenCalledTimes(2)
    expect(first.close).not.toHaveBeenCalled()
  })
})
