// Die eigenen deutschen Wörter des Regelwerks (die Namen des SRD stehen in data/de.json)
import type { SrdLocale } from '../locale.ts'

export const DE: SrdLocale = {
  noble: { riverland: '{given} {family} von {seat}', highland: '{given} {family}, Hüter von {seat}' },
  feminineNoble: template => template.replace('Hüter von', 'Hüterin von'),
  epithets: { m: ['der Kühne', 'der Grimme', 'der Schnelle'], f: ['die Kühne', 'die Grimme', 'die Schnelle'] },
  epithetAfterFamily: ', genannt {epithet}',
  shopKinds: { general: 'Krämerladen', weaponsmith: 'Waffenschmiede', armorer: 'Rüstungsschmiede', alchemist: 'Alchemist', stable: 'Stall', artisan: 'Handwerkerwerkstatt' },
  settlementTypes: { hamlet: 'Weiler', village: 'Dorf', town: 'Kleinstadt', city: 'Stadt' },
  features: {
    well: { label: 'Brunnen', descriptions: ['Ein Steinbrunnen mit knarrender Winde.', 'Eine Quelle, die in einen moosigen Trog läuft.'] },
    shrine: { label: 'Schrein', descriptions: ['Ein kleiner Wegschrein mit frischen Blumen.', 'Ein bemalter Bildstock unter einem kleinen Dach.'] },
    temple: { label: 'Tempel', descriptions: ['Ein Tempel aus grauem Stein mit einer Bronzetür.', 'Ein hoher Tempel, dessen Glocken man in der ganzen Stadt hört.'] },
    mill: { label: 'Mühle', descriptions: ['Eine Wassermühle, deren Rad seit Jahren quietscht.', 'Eine Windmühle auf dem Hügel, weithin zu sehen.'] },
    smithy: { label: 'Schmiede', descriptions: ['Eine rußige Schmiede, in der ab dem Morgengrauen der Hammer klingt.'] },
    inn: { label: 'Gasthaus', descriptions: ['Ein niedriges Gasthaus mit schiefem Schild und warmem Herd.'] },
    market: { label: 'Marktplatz', descriptions: ['Ein gepflasterter Platz mit überdachten Ständen.'] },
    walls: { label: 'Stadtmauer', descriptions: ['Ein Mauerring mit zwei Torhäusern.', 'Ein alter Palisadenzaun, vielfach geflickt.'] },
    harbour: { label: 'Hafen', descriptions: ['Ein Hafen mit hölzernen Stegen, der nach Teer und Fisch riecht.'] }
  },
  innSigns: { pattern: 'Zum {adjective} {noun}', adjectives: ['Goldenen', 'Schiefen', 'Schlafenden', 'Roten', 'Lachenden', 'Silbernen', 'Wandernden'], nouns: ['Hirsch', 'Kessel', 'Greif', 'Eber', 'Anker', 'Hahn', 'Bären'] },
  encounterHooks: ['Sie fliehen vor etwas Schlimmerem.', 'Sie bewachen etwas, das sie nicht nennen wollen.', 'Sie haben seit Wochen keine Reisenden gesehen und sind hungrig.', 'Sie wurden bezahlt, jeden auf diesem Pfad aufzuhalten.', 'Sie folgen einer Fährte, die die Gruppe trägt.'],
  npc: {
    roles: { innkeeper: 'Wirt', smith: 'Schmied', merchant: 'Händler', farmer: 'Bauer', guard: 'Wache', bandit: 'Bandit', hunter: 'Jäger', priest: 'Priester', cultist: 'Kultist', noble: 'Adliger', scholar: 'Gelehrter', spy: 'Spion', sailor: 'Seemann', herbalist: 'Kräuterkundiger' },
    traits: { 'generous': 'großzügig', 'miserly': 'geizig', 'bold': 'kühn', 'timid': 'furchtsam', 'honest': 'ehrlich', 'deceitful': 'verlogen', 'calm': 'ruhig', 'hot-tempered': 'jähzornig', 'curious': 'neugierig', 'incurious': 'gleichgültig', 'pious': 'fromm', 'irreverent': 'respektlos' },
    wants: {
      'pay-debt': 'eine alte Schuld zu begleichen', 'bigger-shop': 'an einen größeren Ort zu ziehen', 'find-heir': 'jemanden zu finden, der übernimmt', 'keep-peace': 'den Frieden um jeden Preis zu wahren',
      'earn-name': 'sich einen Namen zu machen, an den man sich erinnert', 'rare-plant': 'eine Pflanze zu finden, die es angeblich nicht mehr gibt', 'revenge': 'eine alte Rechnung zu begleichen', 'forbidden-knowledge': 'zu erfahren, was nicht gewusst werden soll',
      'climb-higher': 'über den eigenen Stand aufzusteigen', 'atone': 'eine eigene Tat wiedergutzumachen', 'protect-family': 'die Familie zu schützen', 'see-the-sea': 'das Meer zu sehen, bevor es zu Ende geht'
    },
    secrets: {
      'owes-someone': 'schuldet einer gefährlichen Person mehr, als sich zahlen lässt', 'saw-something': 'hat auf der Straße etwas gesehen und es nie gemeldet', 'false-name': 'ist nicht, wer die Person zu sein vorgibt',
      'hides-someone': 'versteckt eine Person, nach der gesucht wird', 'serves-another': 'dient heimlich jemand anderem', 'stole-something': 'hat etwas genommen, das nicht der Person gehört, und besitzt es noch'
    },
    hooks: ['Die Person weiß mehr, als sie sagt.', 'Die Person wartet auf jemanden, der zu spät kommt.', 'Die Person tauscht einen Gefallen gegen einen Gefallen.', 'Die Person war lange vor allen anderen hier.']
  },
  npcDescription: p => `${p.role} (${p.traits}). Strebt danach, ${p.want}.${p.secret ? ` Geheimnis: ${p.secret}.` : ''}${p.hook ? ` ${p.hook}` : ''}`,
  dangers: { low: 'gering', moderate: 'mittel', high: 'hoch' },
  encounterFact: p => `Begegnung (${p.danger}${p.budget === undefined ? '' : `, ${p.budget} EP`}): ${p.creatures}${p.hook ? `. ${p.hook}` : ''}`,
  creatureLabel: 'Kreatur',
  workshop: {
    label: 'SRD 5.2.1',
    settlement: { label: 'Hauptsiedlung', hint: 'Die Größe der Siedlung, in der die Geschichte beginnt.' },
    danger: { label: 'Übliche Gefahr der Begegnungen', hint: 'Bestimmt das EP-Budget, das der Prompt für jede Stufe nennt.' },
    magicItems: 'Magische Gegenstände als Belohnung',
    encountersBlock: { title: 'Wichtige Begegnungen', hint: 'Kämpfe und spannende Szenen, die die Geschichte haben muss, mit den gewünschten Kreaturen.' },
    rewardsBlock: { title: 'Belohnungen', hint: 'Schätze, Münzen und magische Gegenstände und wo die Gruppe sie findet.' },
    section: 'Regelfakten (SRD 5.2.1)',
    rules: p => `Die Figuren haben ${p.from === p.to ? `Stufe ${p.from}` : `Stufe ${p.from} bis ${p.to}`}; nutze die Regeln und die Kreaturen der SRD 5.2.1.`,
    mainSettlement: p => `Hauptsiedlung: ${p.type}.`,
    budget: p => `Begegnungsbudget (Gefahr: ${p.danger}), Stufe ${p.level}: ${p.perCharacter} EP pro Figur, ${p.total} EP für ${p.size} Figuren.`,
    creatures: 'Schreibe Kreaturen als creature:Name mit dem genauen SRD-Namen (englisch oder deutsch) und wähle Kreaturen, deren EP-Werte zum Budget passen.',
    magic: p => (p.allowed ? 'Magische Gegenstände dürfen als Belohnung vorkommen; gib jedem eine Seltenheit (common, uncommon, rare, very-rare, legendary, artifact).' : 'Gib keine magischen Gegenstände als Belohnung.')
  },
  story: {
    unknownCreature: p => `„${p.name}“ ist keine SRD-Kreatur (am ähnlichsten: ${p.candidates}).`,
    creatureMatched: p => `„${p.name}“ als SRD-Kreatur „${p.match}“ gelesen.`,
    creatureRefFixed: p => `„${p.value}“ als „${p.fixed}“ gelesen.`,
    notACreature: p => `„${p.value}“ ist kein Kreatur-Verweis; schreibe creature:Name.`,
    unknownValue: p => `Unbekannter Wert „${p.value}“ (erlaubt: ${p.allowed}).`
  }
}
