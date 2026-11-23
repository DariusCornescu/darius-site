// The athletics career, shown on the About page as an athlete profile.

export type PersonalBest = { event: string; mark: string; date: string; where: string }
export type Honour = { year: string; competition: string; event: string; place: string; mark: string }

export const athletics = {
  discipline: 'Sprints',
  events: ['60 m', '100 m', '200 m', '4×100 m', '4×400 m'],
  club: 'CSU Cluj-Napoca',
  clubs: [
    { name: 'CSȘ Ploiești', years: 'until 2023', coaches: 'Maria Andrei, Florin Andrei' },
    { name: 'CSU Cluj-Napoca', years: '2024', coaches: '' }, // TODO coach
  ],
  summary:
    'Sprinter from CSȘ Ploiești, coached by Maria and Florin Andrei, later racing for CSU Cluj-Napoca. Romanian U20 champion indoors over 60 m and with the 4×100 m relay.',
  personalBests: [
    { event: '60 m', mark: '6.91', date: '4 Mar 2023', where: 'Romanian U20 Indoor Championships, București' },
    { event: '100 m', mark: '10.87', date: '23 Jul 2022', where: '' }, // TODO competition name
    { event: '200 m', mark: '22.41', date: '30 Jun 2024', where: 'Romanian Championships, Cluj Arena' },
    { event: '4×100 m', mark: '41.92', date: '16 Jul 2022', where: 'Denizli, Türkiye' }, // TODO competition name
    { event: '4×400 m', mark: '3:21.24', date: '9 Jul 2023', where: 'Craiova' },
  ] satisfies PersonalBest[],
  // National championship placings, newest first.
  honours: [
    { year: '2023', competition: 'Romanian U20 Indoor Championships, București', event: '60 m', place: '1', mark: '6.91' },
    { year: '2022', competition: 'Romanian U20 Championships, Cluj-Napoca', event: '4×100 m', place: '1', mark: '43.02' },
    { year: '2022', competition: 'Romanian U20 Championships, Cluj-Napoca', event: '100 m', place: '2', mark: '10.99' },
    { year: '2022', competition: 'Romanian U20 Championships, Cluj-Napoca', event: '4×400 m', place: '2', mark: '3:21.65' },
  ] satisfies Honour[],
  sources: [
    { label: 'World Athletics profile', href: 'https://worldathletics.org/athletes/romania/darius-constantin-cornescu-14988725' },
    { label: 'Jurnalist Sportiv, 3 Jul 2022', href: 'https://jurnalistsportiv.ro/stafeta-de-4x100m-a-clubului-sportiv-scolar-ploiesti-campioana-a-romaniei-la-u20/' },
    { label: 'Prahova Business, 4 Jul 2022', href: 'https://www.prahovabusiness.ro/css-ploiesti-campioana-a-romaniei-la-stafeta-4x100-metri-baieti/' },
    { label: 'CS Universitatea Cluj, 9 May 2024', href: 'https://u-cluj.ro/concursul-atletic-memorial-cluj-napoca-ajuns-la-editia-28/' },
  ],
}
