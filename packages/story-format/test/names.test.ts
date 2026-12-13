import { describe, expect, it } from 'vitest'
import { fixNames, nameKey } from '../src'

describe('nameKey', () => {
  it('ignores case, accents, ligatures, spaces and hyphens', () => {
    expect(nameKey('Vælmoor')).toBe(nameKey('vaelmoor'))
    expect(nameKey('Reed Wraith')).toBe(nameKey('ReedWraith'))
    expect(nameKey('Æst-Ola')).toBe('aestola')
    expect(nameKey('Stra\u00DFe')).toBe('strasse')
  })
})

describe('fixNames', () => {
  const names = ['Glasmarsh', 'Ferry of Osk', 'Osk', 'Vælmoor']

  it('repairs spelling variants and close typos in every text, once reported per variant', () => {
    const { data, findings } = fixNames({
      campaign: { name: 'The Glass-marsh', description: 'From the ferry of Osk to the Glasmarch.' },
      entries: [{ id: 'location:glasmarsh', name: 'Glasmarch', text: 'In Vaelmoor, near the GLASMARSH.' }]
    }, names)
    expect(data).toEqual({
      campaign: { name: 'The Glasmarsh', description: 'From the Ferry of Osk to the Glasmarsh.' },
      entries: [{ id: 'location:glasmarsh', name: 'Glasmarsh', text: 'In Vælmoor, near the Glasmarsh.' }]
    })
    expect(findings.map(f => `${f.code} ${f.params?.name}→${f.params?.to} ${f.params?.count}`)).toEqual([
      'nameFixed Glass-marsh→Glasmarsh 1',
      'nameFixed ferry of Osk→Ferry of Osk 1',
      'nameFixed Glasmarch→Glasmarsh 2',
      'nameFixed Vaelmoor→Vælmoor 1',
      'nameFixed GLASMARSH→Glasmarsh 1'
    ])
  })

  it('leaves references, inflections, short names and other words alone', () => {
    const input = {
      entries: [{ location: 'location:Glasmarch', text: 'Glasmarshs reeds; Osks ferry; Ask the Oak; Flasmarsh; Glas marsh.' }]
    }
    const { data, findings } = fixNames(input, names)
    expect(data).toEqual(input)
    expect(findings).toEqual([])
  })

  it('does nothing without names', () => {
    const input = { campaign: { name: 'X' } }
    expect(fixNames(input, [' '])).toEqual({ data: input, findings: [] })
  })
})
