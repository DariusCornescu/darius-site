// The athletics career: results, personal bests and their sources.

export type PersonalBest = { event: string; mark: string; date: string; where: string; note?: string }

export const athletics = {
  headline: 'Built on the track',
  summary:
    'Sprinter from CSȘ Ploiești, coached by Maria and Florin Andrei, later racing for CSU Cluj-Napoca. Romanian U20 champion indoors over 60 m and with the 4×100 m relay.',
  clubs: [
    { name: 'CSȘ Ploiești', years: 'until 2023', coaches: 'Maria Andrei, Florin Andrei' },
    { name: 'CSU Cluj-Napoca', years: '2024', coaches: '' }, // TODO coach
  ],
  personalBests: [
    { event: '60 m', mark: '6.91', date: '4 Mar 2023', where: 'Romanian U20 Indoor Championships, București', note: 'Gold' },
    { event: '100 m', mark: '10.87', date: '23 Jul 2022', where: '' }, // TODO competition name
    { event: '200 m', mark: '22.41', date: '30 Jun 2024', where: 'Romanian Championships, Cluj Arena' },
    { event: '4×100 m', mark: '41.92', date: '16 Jul 2022', where: 'Denizli, Türkiye' }, // TODO competition name
    { event: '4×400 m', mark: '3:21.24', date: '9 Jul 2023', where: 'Craiova' },
  ] satisfies PersonalBest[],
  // The story beats, in order. Each one becomes a pinned moment on the homepage.
  moments: [
    {
      year: '2022',
      title: 'Three medals in one weekend',
      body: 'U20 National Championships in Cluj-Napoca: national title with the 4×100 m relay (43.02), silver in the 100 m (10.99) and silver with the 4×400 m relay (3:21.65).',
      stat: '10.99',
      statLabel: '100 m silver',
    },
    {
      year: '2022',
      title: 'Racing abroad',
      body: 'A 41.92 relay in Denizli, Türkiye, and a 10.87 personal best over 100 m the same month.',
      stat: '10.87',
      statLabel: '100 m personal best',
    },
    {
      year: '2023',
      title: 'National champion indoors',
      body: 'Romanian U20 Indoor Championships in București: first place in the 60 m in 6.91, still my personal best.',
      stat: '6.91',
      statLabel: '60 m, U20 national title',
    },
    {
      year: '2024',
      title: 'A new club, a new city',
      body: 'Racing for CSU Cluj-Napoca at the senior Romanian Championships while starting to build software full time.',
      stat: '22.41',
      statLabel: '200 m season best',
    },
  ],
  sources: [
    { label: 'World Athletics profile', href: 'https://worldathletics.org/athletes/romania/darius-constantin-cornescu-14988725' },
    { label: 'Jurnalist Sportiv, 3 Jul 2022', href: 'https://jurnalistsportiv.ro/stafeta-de-4x100m-a-clubului-sportiv-scolar-ploiesti-campioana-a-romaniei-la-u20/' },
    { label: 'Prahova Business, 4 Jul 2022', href: 'https://www.prahovabusiness.ro/css-ploiesti-campioana-a-romaniei-la-stafeta-4x100-metri-baieti/' },
    { label: 'CS Universitatea Cluj, 9 May 2024', href: 'https://u-cluj.ro/concursul-atletic-memorial-cluj-napoca-ajuns-la-editia-28/' },
  ],
}
