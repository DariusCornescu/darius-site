// The company profiles and the parsing rules are in English. This small word list puts the usual
// Romanian way of asking for companies into English, so the same rules can read it.

// Country names as the Romanian page shows them; the parser reads the same list backwards.
export const COUNTRIES_RO: Record<string, string> = {
  'united states': 'Statele Unite',
  switzerland: 'Elveția',
  france: 'Franța',
  china: 'China',
  sweden: 'Suedia',
  'united kingdom': 'Regatul Unit',
  norway: 'Norvegia',
  romania: 'România',
  denmark: 'Danemarca',
  spain: 'Spania',
  finland: 'Finlanda',
  germany: 'Germania',
  india: 'India',
  netherlands: 'Olanda',
  australia: 'Australia',
  canada: 'Canada',
  italy: 'Italia',
  ireland: 'Irlanda',
  singapore: 'Singapore',
  iceland: 'Islanda',
  'south korea': 'Coreea de Sud',
  belgium: 'Belgia',
  poland: 'Polonia',
  luxembourg: 'Luxemburg',
  austria: 'Austria',
  portugal: 'Portugalia',
  brazil: 'Brazilia',
  'new zealand': 'Noua Zeelandă',
  japan: 'Japonia',
  indonesia: 'Indonezia',
  greece: 'Grecia',
  russia: 'Rusia',
  croatia: 'Croația',
  lithuania: 'Lituania',
  ukraine: 'Ucraina',
  hungary: 'Ungaria',
  bulgaria: 'Bulgaria',
  moldova: 'Moldova',
  'czech republic': 'Cehia',
  kuwait: 'Kuweit',
  vietnam: 'Vietnam',
  turkey: 'Turcia',
  argentina: 'Argentina',
  egypt: 'Egipt',
  chile: 'Chile',
  mexico: 'Mexic',
  taiwan: 'Taiwan',
  'hong kong': 'Hong Kong',
}

const LETTERS: Record<string, string> = { ø: 'o', æ: 'ae', ł: 'l', đ: 'd', ß: 'ss' }

// Lower case without accents, so "Zürich" and "Zurich" are the same word.
export const plain = (text: string): string =>
  text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[øæłđß]/g, (letter) => LETTERS[letter])

// Words that only a Romanian question has. Without one of them the text is left as it was typed.
const ROMANIAN = /\b(companii|companie|firme|firma|afaceri|producatori|furnizori|din|cu|care|pentru|angajati|fondate|infiintate|peste|lucreaza)\b/

// Longer phrases come before the words they contain.
const PHRASES: [string, string][] = [
  // Numbers and dates
  ['cu exceptia|(?:din|in) afara(?: de)?|exceptand|fara cele din|nu din|nu in', 'excluding'],
  ['mai mult de|mai multi de|mai multe de|peste', 'more than'],
  ['mai putin de|mai putini de|mai putine de|sub', 'fewer than'],
  ['cel putin|minim', 'at least'],
  ['cel mult|maxim|pana la', 'at most'],
  ['intre', 'between'],
  ['la (\\d+) km de', 'within $1 km of'],
  ['langa|aproape de', 'near'],
  ['de angajati|angajati|de oameni|oameni', 'employees'],
  ['cifra de afaceri(?: de)?|venituri(?: de)?|venit(?: de)?', 'revenue'],
  ['de miliarde|miliarde|miliard', 'billion'],
  ['de milioane|milioane|milion', 'million'],
  ['de mii|mii|mie', 'thousand'],
  ['(?:de )?(?:dolari|euro)', ''],
  ['fondat[ea]?|infiintat[ea]?', 'founded'],
  ['dupa', 'after'],
  ['inainte de', 'before'],
  ['listat[ea] la bursa|listat[ea]|cotat[ea]|publice', 'publicly traded'],
  ['privat[ea]', 'private'],
  // Places
  ['statele unite(?: ale americii)?|sua|americane?', 'united states'],
  ['regatului unit|marea britanie|marii britanii|anglia|britanice?', 'united kingdom'],
  ['tarile de jos|olanda|olandei|olandeze', 'netherlands'],
  ['europa de est|estul europei', 'eastern europe'],
  ['europa de vest|vestul europei', 'western europe'],
  ['europa|europei|europene?', 'europe'],
  ['ue|uniunea europeana', 'european union'],
  ['america de nord', 'north america'],
  ['america de sud', 'south america'],
  ['orientul mijlociu', 'middle east'],
  ['tarile nordice', 'nordics'],
  ['scandinavi[ae]i?', 'scandinavia'],
  ['asiei', 'asia'],
  ['africii', 'africa'],
  ['romanesti', 'romania'],
  ['nemtesti|germane', 'germany'],
  ['frantuzesti|franceze', 'france'],
  ['elvetiene', 'switzerland'],
  ['suedeze', 'sweden'],
  ['norvegiene', 'norway'],
  ['daneze', 'denmark'],
  ['spaniole', 'spain'],
  ['chinezesti', 'china'],
  ['bucuresti(?:ului)?', 'bucharest'],
  ['londra', 'london'],
  ['copenhaga', 'copenhagen'],
  // Industries and products
  ['energie (?:curata|verde)', 'clean energy'],
  ['energie regenerabila|energii regenerabile', 'renewable energy'],
  ['alimente si bauturi|alimentar[ea]', 'food and beverage'],
  ['comert (?:online|electronic)', 'e-commerce'],
  ['securitate cibernetica', 'cybersecurity'],
  ['inteligenta artificiala', 'artificial intelligence'],
  ['resurse umane', 'hr solutions'],
  ['dispozitive medicale', 'medical devices'],
  ['petrol si gaze', 'oil and gas'],
  ['tratarea apei', 'water treatment'],
  ['gestionarea deseurilor|deseuri', 'waste management'],
  ['imobiliar[ea]', 'real estate'],
  ['constructi[ei]i?', 'construction'],
  ['logistic[aei]', 'logistics'],
  ['transport(?:uri)?', 'transportation'],
  ['farmaceutic[ea]|medicamente', 'pharmaceutical'],
  ['sanatate', 'healthcare'],
  ['spitale', 'hospitals'],
  ['ambalaje', 'packaging'],
  ['cosmetice', 'cosmetics'],
  ['baterii', 'battery'],
  ['semiconductori', 'semiconductor'],
  ['telecomunicatii', 'telecommunications'],
  ['agricultura|agricole', 'agriculture'],
  ['minerit|miniere', 'mining'],
  ['asigurari', 'insurance'],
  ['banci|bancare', 'banks'],
  ['turism', 'tourism'],
  ['hoteluri', 'hotels'],
  ['educatie', 'education'],
  ['robotica|roboti', 'robotics'],
  ['mobila|mobilier', 'furniture'],
  ['textile', 'textile'],
  ['otel', 'steel'],
  ['mase plastice|plastic', 'plastics'],
  ['chimic[ea]', 'chemicals'],
  ['vinuri|vin', 'wine'],
  ['bere', 'beer'],
  ['echipamente', 'equipment'],
  ['consultanta', 'consulting'],
  ['contabilitate', 'accounting'],
  ['jocuri(?: video)?', 'gaming'],
  // Everything around them
  ['companii(?:le)?|companie|firme(?:le)?|firma|afaceri', 'companies'],
  ['producatori(?: de)?', 'manufacturers of'],
  ['furnizori(?: de)?', 'suppliers of'],
  ['care (?:produc|fac|fabrica|vand|ofera|lucreaza(?: in)?)', 'that make'],
  ['care|ce', 'that'],
  ['pentru', 'for'],
  ['din|in', 'in'],
  ['cu', 'with'],
  ['si', 'and'],
  ['sau|ori', 'or'],
  ['de|la|al|ale|a|o|un|sunt|au|domeniul|vreau|caut', ''],
]

// Feminine names change their ending with the question: Germania, Germaniei.
const countries = Object.entries(COUNTRIES_RO).map(([english, romanian]): [string, string] => {
  const name = plain(romanian)
  return [name.endsWith('a') ? `${name.slice(0, -1)}(?:a|ei)` : name, english]
})

const RULES = [...countries, ...PHRASES].map(([words, english]) => [new RegExp(`(?<![a-z0-9-])(?:${words})(?![a-z0-9-])`, 'g'), english] as const)

// The English reading of a Romanian question, or null when it is not one.
export function fromRomanian(query: string): string | null {
  let text = plain(query)
  if (!ROMANIAN.test(text)) return null
  // Romanian writes 1,5 for one and a half.
  text = text.replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2')
  for (const [pattern, english] of RULES) text = text.replace(pattern, english)
  return text.replace(/\s+/g, ' ').replace(/ ([,.?!])/g, '$1').trim()
}
