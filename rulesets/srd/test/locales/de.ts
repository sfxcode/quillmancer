// Deutsche Beispiele für die Tests des Imports
export const ABOLETH_DE = ['Aboleth', 'Große Aberration, rechtschaffen böse', 'RK 17   Initiative +7 (17)', 'TP 150 (20W10+40)', 'Stä 21 +5 +5   Ges 9 −1 +3   Kon 15 +2 +6', 'Int 18 +4 +8   Wei 15 +2 +6   Cha 18 +4 +4', 'HG 10 (EP 5.900 oder 7.200 im Hort; ÜB +4)']

export const KNOWN_DE: Record<string, string> = {
  'aboleth': 'Aboleth',
  'adult-gold-dragon': 'Ausgewachsener Golddrache',
  'werewolf': 'Werwolf'
}

// magic items the fingerprints cannot tell apart, the guesses by features and the hand-checked list
export const KNOWN_MAGIC_DE: Record<string, string> = {
  'vorpal-sword': 'Henkersschwert',
  'bag-of-holding': 'Nimmervoller Beutel',
  'sentinel-shield': 'Wächterschild',
  'adamantine-armor': 'Adamantrüstung',
  'cape-of-the-mountebank': 'Umhang des Scharlatans',
  'gloves-of-swimming-and-climbing': 'Handschuhe des Schwimmens und Kletterns',
  'brazier-of-commanding-fire-elementals': 'Feuerschale der Feuerelementar-Herrschaft',
  'ring-of-x-ray-vision': 'Ring der Durchsicht'
}

export const ADAMANTINE_DE = ['Magische Gegenstände A–Z', 'Adamantrüstung', 'Rüstung (beliebige mittelschwere oder schwere', 'Rüstung außer Fellrüstung), ungewöhnlich', '', 'Diese Rüstung ist mit Adamant verstärkt.', 'Monster']
export const BERSERKER_DE = ['Magische Gegenstände A–Z', 'Berserkeraxt', 'Waffe (Hellebarde, Streitaxt oder Zweihandaxt),', 'selten (erfordert Einstimmung)', 'Du erhältst einen Bonus von +1.', 'Monster']

// gear: two tables side by side, and rows the layout broke apart (names first, then weights, then costs)
export const FOCI_DE = [
  '      Arkane Fokusse                                         Druidische Fokusse',
  '      Fokus                              Gewicht Kosten      Fokus                              Gewicht      Kosten',
  '      Kristall                             0,5 kg    10 GM   Holzstab (auch Kampfstab)               2 kg     5 GM',
  '      Kugel                                1,5 kg    20 GM   Mistelzweig                                −     1 GM'
]
export const DRUIDIC_DE = [['Holzstab (auch Kampfstab)', 2, 500], ['Mistelzweig', null, 100]]
export const TACK_DE = [
  '      Sattel und Zaumzeug, Geschirr und',
  '      Fuhrwerke',
  '      Gegenstand                      Gewicht       Kosten',
  '      Futter (pro Tag)                    5 kg        5 KM',
  '      Sattel',
  '        Exotischer Sattel                20 kg       60 GM',
  '        Militärsattel',
  '        Reitsattel',
  '                                        15 kg',
  '                                      12,5 kg',
  '                                                    20 GM',
  '                                                    10 GM'
]
export const KNOWN_GEAR_DE: Record<string, string> = {
  'rope': 'Seil',
  'lantern-hooded': 'Abdeckbare Laterne',
  'bullets-firearm': 'Munition (Feuerwaffe)',
  'saddle-military': 'Militärsattel',
  'mastiff': 'Dogge',
  'viol': 'Gambe',
  'woodcarvers-tools': 'Holzschnitzwerkzeug'
}

// Ein deutscher Entwurf mit deutschen Kreaturnamen, und was die deutschen Befunde sagen
export const GERMAN_DRAFT = {
  campaign: { name: 'Die Mühle' },
  entries: [{ ref: 'npc:wirt', type: 'npc', name: 'Der Wirt', fields: { statBlock: 'ref:creature:Banditenhauptmann' } }],
  encounters: [{ ref: 'enc:keller', name: 'Im Keller', participants: [{ target: 'creature:Riesenspinne' }, { target: 'creature:Werwölfe' }, { target: 'creature:Skelet' }] }],
  sessions: []
}
export const GERMAN_MATCHED = '„Skelet“ als SRD-Kreatur „Skelett“ gelesen.'
export const GERMAN_CREATURES = { Banditenhauptmann: 'bandit-captain', Riesenspinne: 'giant-spider', Werwölfe: 'werewolf', Skelet: 'skeleton' }

// The German fact line of a rolled encounter (danger "mittel", budget in EP)
export const GERMAN_FACT = /^Begegnung \(mittel, \d+ EP\): /

// A German NPC description: "Wache (…). Strebt danach, …"
export const GERMAN_NPC = /^\S.* \(.+\)\. Strebt danach, /
