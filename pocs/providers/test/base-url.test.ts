import { describe, expect, it } from 'vitest'
import { isLocalHost, parseBaseUrl, requireSecureBaseUrl } from '../src/index'

const hostOf = (raw: string) => new URL(raw).hostname

describe('isLocalHost', () => {
  it('accepts exactly the three local hosts', () => {
    for (const raw of ['http://localhost', 'http://127.0.0.1:8080', 'http://[::1]:11434']) expect(isLocalHost(hostOf(raw))).toBe(true)
  })

  it('rejects look-alikes', () => {
    for (const raw of ['http://localhost.', 'http://localhost.evil.com', 'http://127.0.0.1.evil.com', 'http://[::ffff:127.0.0.1]', 'http://127.0.0.2', 'http://evil.com']) {
      expect(isLocalHost(hostOf(raw)), raw).toBe(false)
    }
  })
})

describe('parseBaseUrl', () => {
  it('parses http and https with a host', () => {
    expect(parseBaseUrl('https://api.example.com/v1')?.hostname).toBe('api.example.com')
    expect(parseBaseUrl('HTTP://Example.com')?.protocol).toBe('http:')
  })

  it('rejects other schemes, missing hosts, credentials, query and fragment', () => {
    for (const raw of ['ws://localhost', 'ftp://x.com', 'file:///etc', 'not a url', '', 'https://', 'https://u:p@x.com', 'https://u@x.com', 'https://x.com?a=1', 'https://x.com#f']) {
      expect(parseBaseUrl(raw), raw).toBeUndefined()
    }
  })

  it('does not let userinfo or backslash tricks disguise the host', () => {
    expect(parseBaseUrl('http://localhost#@evil.com')).toBeUndefined()
    expect(parseBaseUrl('http://localhost@evil.com')).toBeUndefined()
    const slash = parseBaseUrl('http://evil.com\\@localhost')
    expect(slash === undefined || !isLocalHost(slash.hostname)).toBe(true)
  })
})

describe('requireSecureBaseUrl', () => {
  it('allows https and local http, refuses other http', () => {
    expect(() => requireSecureBaseUrl('p', 'https://evil.com/x')).not.toThrow()
    expect(() => requireSecureBaseUrl('p', 'http://127.0.0.1:1/x')).not.toThrow()
    expect(() => requireSecureBaseUrl('p', 'HTTP://evil.com/x')).toThrow(/https/)
    expect(() => requireSecureBaseUrl('p', 'http://localhost.evil.com/x')).toThrow(/https/)
    expect(() => requireSecureBaseUrl('p', 'http://[::ffff:127.0.0.1]/x')).toThrow(/https/)
  })

  it('can be opted out of', () => {
    expect(() => requireSecureBaseUrl('p', 'http://evil.com', true)).not.toThrow()
  })
})
