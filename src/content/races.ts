import type { Localized } from '@/i18n/types'

// Every timed race on the World Athletics profile, copied on 21 Dec 2026, newest first.
// Only official meets registered there: earlier seasons and some university races are not on it.
export type Race = {
  date: string
  event: string
  mark: string
  // Tailwind in m/s, when the source lists it. Above +2.0 a time doesn't count as a record.
  wind?: number
  meet: keyof typeof meets
  city: string
  // World Athletics codes: F final, F2 final heat 2, H1 heat 1, SF semi-final.
  round: string
  place?: number
}

export const meets = {
  u23: { en: 'Romanian U23 Championships', ro: 'Campionatele Naționale U23' },
  u20i: { en: 'Romanian U20 Indoor Championships', ro: 'Campionatele Naționale U20 în sală' },
  u20: { en: 'Romanian U20 Championships', ro: 'Campionatele Naționale U20' },
  u18: { en: 'Romanian U18 Championships', ro: 'Campionatele Naționale U18' },
  seni: { en: 'Romanian Senior Indoor Championships', ro: 'Campionatele Naționale de Seniori în sală' },
  sen: { en: 'Romanian Senior Championships', ro: 'Campionatele Naționale de Seniori' },
  balkan: { en: 'Balkan U20 Championships', ro: 'Campionatele Balcanice U20' },
  cupa: { en: 'National Cup', ro: 'Cupa Națională' },
  school: { en: 'National Schools Championships & Romanian Senior Cup', ro: 'Campionatul Național Școlar & Cupa României de Seniori' },
  intcup: { en: 'Romanian International Championships & Senior Cup', ro: 'Campionatele Internaționale ale României & Cupa României de Seniori' },
  iolu20: { en: 'Romanian International Championships “Iolanda Balaș Söter” & U20 National Championship, stage 1', ro: 'Campionatele Internaționale ale României „Iolanda Balaș Söter” & Campionatul Național U20, etapa 1' },
  iol: { en: 'Romanian International Championships “Iolanda Balaș Söter”', ro: 'Campionatele Internaționale ale României „Iolanda Balaș Söter”' },
  comb1: { en: 'Senior & U23 National Championship, stage 1', ro: 'Campionatul Național de Seniori & U23, etapa 1' },
  stage2: { en: 'Senior, U23 & U20 National Championship, stage 2', ro: 'Campionatul Național de Seniori, U23 & U20, etapa 2' },
  stage1: { en: 'National Championship, stage 1', ro: 'Campionatul Național, etapa 1' },
  nat: { en: 'National Championship', ro: 'Campionatul Național' },
  rma: { en: 'RMA București Cup & Municipal Championship', ro: 'Cupa RMA București & Campionatul Municipal' },
} satisfies Record<string, Localized<string>>

export const races: Race[] = [
  { date: '2024-07-21', event: '200 m', mark: '22.49', meet: 'u23', city: 'Craiova', round: 'F2', place: 4 },
  { date: '2024-07-20', event: '100 m', mark: '11.16', meet: 'u23', city: 'Craiova', round: 'H3', place: 4 },
  { date: '2024-06-30', event: '200 m', mark: '22.41', wind: 0.3, meet: 'sen', city: 'Cluj-Napoca', round: 'F4', place: 2 },
  { date: '2024-06-29', event: '4×100 m', mark: '42.26', meet: 'sen', city: 'Cluj-Napoca', round: 'F', place: 4 },
  { date: '2024-06-29', event: '100 m', mark: '11.11', wind: -0.3, meet: 'sen', city: 'Cluj-Napoca', round: 'H4', place: 4 },
  { date: '2024-05-18', event: '100 m', mark: '10.92', wind: 2.2, meet: 'iol', city: 'Craiova', round: 'H3', place: 5 },
  { date: '2023-07-09', event: '4×400 m', mark: '3:21.24', meet: 'sen', city: 'Craiova', round: 'F', place: 3 },
  { date: '2023-07-08', event: '100 m', mark: '11.26', wind: 0.2, meet: 'sen', city: 'Craiova', round: 'H2', place: 4 },
  { date: '2023-07-08', event: '4×100 m', mark: '43.46', meet: 'sen', city: 'Craiova', round: 'F2', place: 2 },
  { date: '2023-05-20', event: '200 m', mark: '22.24', wind: 2.2, meet: 'nat', city: 'București', round: 'F2', place: 4 },
  { date: '2023-05-20', event: '100 m', mark: '10.96', wind: 1, meet: 'nat', city: 'București', round: 'F', place: 1 },
  { date: '2023-05-20', event: '100 m', mark: '11.03', wind: -0.4, meet: 'nat', city: 'București', round: 'H1', place: 1 },
  { date: '2023-03-04', event: '60 m', mark: '6.91', meet: 'u20i', city: 'București', round: 'F', place: 1 },
  { date: '2023-03-04', event: '60 m', mark: '7.00', meet: 'u20i', city: 'București', round: 'H1', place: 1 },
  { date: '2023-02-18', event: '60 m', mark: '6.93', meet: 'seni', city: 'București', round: 'H1', place: 4 },
  { date: '2023-02-18', event: '60 m', mark: '6.93', meet: 'seni', city: 'București', round: 'ER', place: 3 },
  { date: '2023-02-04', event: '60 m', mark: '6.92', meet: 'stage2', city: 'București', round: 'F', place: 2 },
  { date: '2023-02-04', event: '60 m', mark: '6.99', meet: 'stage2', city: 'București', round: 'H2', place: 1 },
  { date: '2023-01-21', event: '60 m', mark: '6.99', meet: 'stage1', city: 'București', round: 'F2', place: 2 },
  { date: '2023-01-21', event: '60 m', mark: '6.98', meet: 'stage1', city: 'București', round: 'H4', place: 1 },
  { date: '2022-12-10', event: '60 m', mark: '6.99', meet: 'cupa', city: 'Bacău', round: 'F', place: 1 },
  { date: '2022-12-10', event: '60 m', mark: '7.04', meet: 'cupa', city: 'Bacău', round: 'H2', place: 1 },
  { date: '2022-07-24', event: '200 m', mark: '22.38', wind: 0.2, meet: 'school', city: 'București', round: 'F1', place: 1 },
  { date: '2022-07-23', event: '100 m', mark: '10.87', wind: 1, meet: 'school', city: 'București', round: 'F', place: 1 },
  { date: '2022-07-23', event: '400 m', mark: '51.34', meet: 'school', city: 'București', round: 'F1', place: 6 },
  { date: '2022-07-23', event: '100 m', mark: '11.05', wind: 0.9, meet: 'school', city: 'București', round: 'H2', place: 1 },
  { date: '2022-07-17', event: '200 m', mark: '22.58', wind: -2.2, meet: 'balkan', city: 'Denizli', round: 'F1', place: 3 },
  { date: '2022-07-16', event: '4×100 m', mark: '41.92', meet: 'balkan', city: 'Denizli', round: 'F', place: 3 },
  { date: '2022-07-16', event: '100 m', mark: '11.14', wind: -2.4, meet: 'balkan', city: 'Denizli', round: 'H1', place: 5 },
  { date: '2022-07-02', event: '100 m', mark: '10.99', wind: 0.1, meet: 'u20', city: 'Cluj-Napoca', round: 'F', place: 2 },
  { date: '2022-07-02', event: '100 m', mark: '11.09', wind: 0.2, meet: 'u20', city: 'Cluj-Napoca', round: 'H3', place: 1 },
  { date: '2022-06-24', event: '200 m', mark: '22.60', wind: -1.2, meet: 'sen', city: 'Craiova', round: 'H3', place: 1 },
  { date: '2022-06-24', event: '100 m', mark: '11.34', wind: -0.3, meet: 'sen', city: 'Craiova', round: 'H2', place: 4 },
  { date: '2022-06-05', event: '200 m', mark: '22.41', wind: 0.7, meet: 'iolu20', city: 'Craiova', round: 'F1', place: 1 },
  { date: '2022-06-04', event: '100 m', mark: '11.36', wind: -1.7, meet: 'iolu20', city: 'Craiova', round: 'F', place: 2 },
  { date: '2022-06-04', event: '100 m', mark: '11.47', wind: -2.3, meet: 'iolu20', city: 'Craiova', round: 'H2', place: 1 },
  { date: '2022-05-29', event: '200 m', mark: '22.70', wind: -0.1, meet: 'comb1', city: 'Pitești', round: 'F4', place: 1 },
  { date: '2022-05-28', event: '100 m', mark: '11.12', wind: 1.2, meet: 'comb1', city: 'Pitești', round: 'H1', place: 5 },
  { date: '2022-03-20', event: '200 m indoor', mark: '23.56', meet: 'u20i', city: 'București', round: 'F10', place: 2 },
  { date: '2022-03-19', event: '60 m', mark: '7.01', meet: 'u20i', city: 'București', round: 'F', place: 4 },
  { date: '2022-03-19', event: '60 m', mark: '7.07', meet: 'u20i', city: 'București', round: 'H5', place: 1 },
  { date: '2022-02-26', event: '60 m', mark: '7.09', meet: 'seni', city: 'București', round: 'SF2', place: 6 },
  { date: '2022-02-25', event: '60 m', mark: '7.06', meet: 'seni', city: 'București', round: 'H2', place: 3 },
  { date: '2022-01-29', event: '60 m', mark: '7.10', meet: 'comb1', city: 'București', round: 'H4', place: 3 },
  { date: '2022-01-23', event: '60 m', mark: '7.07', meet: 'rma', city: 'București', round: 'F', place: 4 },
  { date: '2022-01-22', event: '60 m', mark: '7.06', meet: 'rma', city: 'București', round: 'H2', place: 1 },
  { date: '2021-07-30', event: '100 m', mark: '11.41', wind: 0.3, meet: 'u20', city: 'Pitești', round: 'H3', place: 4 },
  { date: '2021-07-17', event: '200 m', mark: '22.93', wind: 0, meet: 'u18', city: 'Pitești', round: 'F1', place: 2 },
  { date: '2021-07-16', event: '100 m', mark: '11.41', wind: -2.1, meet: 'u18', city: 'Pitești', round: 'F', place: 4 },
  { date: '2021-07-16', event: '100 m', mark: '11.46', wind: -1.4, meet: 'u18', city: 'Pitești', round: 'H5', place: 1 },
  { date: '2021-07-04', event: '4×400 m', mark: '3:32.22', meet: 'intcup', city: 'Cluj-Napoca', round: 'F', place: 2 },
  { date: '2021-07-04', event: '200 m', mark: '22.84', wind: -1.5, meet: 'intcup', city: 'Cluj-Napoca', round: 'F3', place: 2 },
]

export const windAided = (race: Race) => (race.wind ?? 0) > 2

// "3:21.24" and "10.87" as a number of seconds.
export const seconds = (mark: string) => {
  const [rest, minutes] = mark.split(':').reverse()
  return Number(rest) + Number(minutes ?? 0) * 60
}

// The races that set a new best legal time in an event, oldest first.
export const recordRaces = (event: string) => {
  let best = Infinity
  return [...races].sort((a, b) => a.date.localeCompare(b.date) || seconds(b.mark) - seconds(a.mark)).filter((race) => {
    if (race.event !== event || windAided(race) || !(seconds(race.mark) < best)) return false
    best = seconds(race.mark)
    return true
  })
}
