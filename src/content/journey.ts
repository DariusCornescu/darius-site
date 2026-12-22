import type { Localized } from '@/i18n/types'

// The story that opens the About page, told over the painted mountain: where it started,
// the hard years next to the good ones, and where it is going.
// A print or a short silent clip shown next to a chapter.
export type JourneyMedia = {
  kind: 'photo' | 'clip'
  // For a clip, src is the video and poster the still shown before it plays.
  src: string
  poster?: string
  width: number
  height: number
  alt: Localized<string>
  caption: Localized<string>
}

export type JourneyChapter = {
  id: string
  when: string
  place: Localized<string>
  // A hard stretch or a high point. Left out for chapters that are neither.
  turn?: 'up' | 'down'
  title: Localized<string>
  body: Localized<string[]>
  fact?: Localized<string>
  media?: JourneyMedia[]
  link?: { href: string; label: Localized<string> }
}

export const journey = {
  heading: { en: 'The Journey', ro: 'Drumul' },
  subtitle: {
    en: 'From where it started to where it’s going.',
    ro: 'De unde a început și încotro merge.',
  },
  turns: {
    up: { en: 'High point', ro: 'Vârf' },
    down: { en: 'Hard year', ro: 'An greu' },
  },
  chapters: [
    {
      id: 'born',
      when: '2004',
      place: { en: 'Romania', ro: 'România' },
      title: { en: 'Where it started', ro: 'De unde a început' },
      body: {
        en: [
          'I was born in 2004. The journey starts here, long before the track, the medals or the first line of code.',
          'Everything further up this mountain was built on these first years.',
        ],
        ro: [
          'M-am născut în 2004. Drumul începe aici, cu mult înainte de pistă, de medalii sau de prima linie de cod.',
          'Tot ce urmează mai sus pe muntele ăsta s-a clădit pe acești primi ani.',
        ],
      },
    },
    {
      id: 'start',
      when: '2013',
      place: { en: 'Ploiești', ro: 'Ploiești' },
      title: { en: 'The first track', ro: 'Prima pistă' },
      body: {
        en: [
          'I started athletics in 2013, in Ploiești. For years there was nothing to show for it: the same track, the same drills, one season after another.',
          'A sprint is decided in hundredths of a second, and each hundredth takes months. I learned early that progress is slow and that it still counts.',
        ],
        ro: [
          'M-am apucat de atletism în 2013, la Ploiești. Ani la rând n-a fost nimic de arătat: aceeași pistă, aceleași exerciții, sezon după sezon.',
          'Un sprint se decide la sutimi de secundă, iar fiecare sutime costă luni. Am învățat devreme că progresul e lent și că tot contează.',
        ],
      },
      media: [
        {
          kind: 'photo', src: '/about/journey-2015.webp', width: 900, height: 657,
          alt: { en: 'Darius as a child, sprinting on an indoor track', ro: 'Darius copil, alergând pe o pistă de sală' },
          caption: { en: 'November\u00a02015', ro: 'Noiembrie\u00a02015' },
        },
      ],
    },
    {
      id: 'balkan',
      when: '2022',
      place: { en: 'Cluj-Napoca\u00a0· Denizli', ro: 'Cluj-Napoca\u00a0· Denizli' },
      turn: 'down',
      title: { en: 'The year that looked best on paper', ro: 'Anul care arăta cel mai bine pe hârtie' },
      body: {
        en: [
          '2022 is the year with the most medals: national U20 champion in the 4×100\u00a0m relay, silver in the 100\u00a0m, and bronze with Romania’s relay at the Balkan U20 Championships.',
          'It was also one of the hardest years I have had. The results and how a year feels are two different things.',
        ],
        ro: [
          '2022 e anul cu cele mai multe medalii: campion național U20 cu ștafeta de 4×100\u00a0m, argint la 100\u00a0m și bronz cu ștafeta României la Balcaniada U20.',
          'A fost și unul dintre cei mai grei ani ai mei. Rezultatele și felul în care se simte un an sunt două lucruri diferite.',
        ],
      },
      fact: { en: 'Balkan U20 Championships\u00a0· bronze, 4×100\u00a0m', ro: 'Campionatele Balcanice U20\u00a0· bronz, 4×100\u00a0m' },
      media: [
        {
          kind: 'photo', src: '/about/journey-balkan.webp', width: 900, height: 1200,
          alt: { en: 'Romania’s 4×100 m relay on the podium at the Balkan U20 Championships, medals around their necks', ro: 'Ștafeta de 4×100 m a României pe podium la Balcaniada U20, cu medaliile la gât' },
          caption: { en: 'Balkan U20 Championships, 2022', ro: 'Balcaniada U20, 2022' },
        },
      ],
      link: { href: '/about#track-log', label: { en: 'Every result', ro: 'Toate rezultatele' } },
    },
    {
      id: 'champion',
      when: '2023',
      place: { en: 'București\u00a0· Cluj-Napoca', ro: 'București\u00a0· Cluj-Napoca' },
      turn: 'up',
      title: { en: 'A title, then a new mountain', ro: 'Un titlu, apoi un munte nou' },
      body: {
        en: [
          'In March 2023 I became national U20 indoor champion in the 60\u00a0m, in 6.91\u00a0seconds.',
          'A few months later I passed the university admission and moved to Cluj-Napoca to study Artificial Intelligence at Babeș-Bolyai. I had just reached one summit and was already standing at the foot of another.',
        ],
        ro: [
          'În martie 2023 am ieșit campion național U20 de sală la 60\u00a0m, cu 6,91\u00a0secunde.',
          'Câteva luni mai târziu am dat admiterea și m-am mutat la Cluj-Napoca, la Inteligență Artificială, la Babeș-Bolyai. Abia ajunsesem pe un vârf și eram deja la poalele altuia.',
        ],
      },
      fact: { en: '60\u00a0m\u00a0· 6.91\u00a0s\u00a0· national U20 indoor champion', ro: '60\u00a0m\u00a0· 6,91\u00a0s\u00a0· campion național U20 de sală' },
      media: [
        {
          kind: 'photo', src: '/about/journey-champion.webp', width: 820, height: 1025,
          alt: { en: 'Darius on the top step of the podium with the gold medal and the diploma', ro: 'Darius pe prima treaptă a podiumului, cu medalia de aur și diploma' },
          caption: { en: 'București, March\u00a02023', ro: 'București, martie\u00a02023' },
        },
        {
          kind: 'clip', src: '/about/journey-2023-podium.mp4', poster: '/about/journey-2023-podium.webp', width: 480, height: 854,
          alt: { en: 'Darius on the podium, receiving the medal and the national champion shirt', ro: 'Darius pe podium, primind medalia și tricoul de campion național' },
          caption: { en: 'The ceremony', ro: 'Premierea' },
        },
      ],
    },
    {
      id: 'university',
      when: '2023–2024',
      place: { en: 'Cluj-Napoca', ro: 'Cluj-Napoca' },
      turn: 'down',
      title: { en: 'Learning to climb again', ro: 'Să învăț din nou să urc' },
      body: {
        en: [
          'University was the new mountain. I had moved to a city I did not know and, for the first time, I was living on my own: I had to learn to look after myself while keeping up with the courses.',
          'That first year, into 2024, was a hard one. For a long time I was climbing without a rhythm. Then, slowly, I found it.',
        ],
        ro: [
          'Facultatea a fost muntele cel nou. Mă mutasem într-un oraș pe care nu-l cunoșteam și, pentru prima dată, locuiam singur: a trebuit să învăț să am grijă de mine și, în același timp, să țin pasul cu cursurile.',
          'Primul an, până în 2024, a fost unul greu. Multă vreme am urcat fără ritm. Apoi, încet, am prins mersul.',
        ],
      },
      fact: { en: 'BSc Artificial Intelligence\u00a0· Babeș-Bolyai University', ro: 'Licență Inteligență Artificială\u00a0· Universitatea Babeș-Bolyai' },
      media: [
        {
          kind: 'photo', src: '/about/journey-cluj.webp', width: 900, height: 1200,
          alt: { en: 'The tower of St. Michael’s Church in Cluj-Napoca at night', ro: 'Turnul Bisericii Sfântul Mihail din Cluj-Napoca, noaptea' },
          caption: { en: 'Cluj-Napoca, a new city', ro: 'Cluj-Napoca, un oraș nou' },
        },
        {
          kind: 'photo', src: '/about/journey-lecture.webp', width: 900, height: 1200,
          alt: { en: 'A laptop open on a desk in a university lecture hall', ro: 'Un laptop deschis pe o bancă, într-un amfiteatru' },
          caption: { en: 'First year', ro: 'Anul întâi' },
        },
      ],
    },
    {
      id: 'lighter',
      when: '2025–2026',
      place: { en: 'Cluj-Napoca\u00a0· București', ro: 'Cluj-Napoca\u00a0· București' },
      turn: 'up',
      title: { en: 'It gets lighter', ro: 'Devine mai ușor' },
      body: {
        en: [
          'Once the rhythm was there, things kept getting easier. My thesis became DermaLens: sixty controlled training runs on skin-lesion images.',
          'In 2026 I finished the degree, joined KlusAI, built the MedOS consent module on my own, and started an MSc in AI in Bucharest.',
        ],
        ro: [
          'Odată prins ritmul, lucrurile au devenit tot mai ușoare. Lucrarea de licență a devenit DermaLens: șaizeci de antrenări controlate pe imagini cu leziuni de piele.',
          'În 2026 am terminat licența, am intrat la KlusAI, am construit singur modulul de consimțământ din MedOS și am început masterul de AI la București.',
        ],
      },
      fact: { en: 'DermaLens\u00a0· KlusAI\u00a0· MSc AI, University of Bucharest', ro: 'DermaLens\u00a0· KlusAI\u00a0· Master AI, Universitatea din București' },
      link: { href: '/work', label: { en: 'See the work', ro: 'Vezi proiectele' } },
    },
    {
      id: 'next',
      when: '2027+',
      place: { en: 'Next', ro: 'Mai departe' },
      title: { en: 'Where it’s going', ro: 'Încotro merge' },
      body: {
        en: [
          'The next mountain is medical AI that can be checked: DermaLens\u00a02.0 for my MSc, and agent systems that can be audited at work.',
          'I know by now that the hard years come before the good ones.',
        ],
        ro: [
          'Următorul munte e AI medical care poate fi verificat: DermaLens\u00a02.0 la master și sisteme cu agenți care pot fi auditate, la muncă.',
          'Știu de acum că anii grei vin înaintea celor buni.',
        ],
      },
      media: [
        {
          kind: 'photo', src: '/about/journey-next.webp', width: 900, height: 1200,
          alt: { en: 'Darius on a mountain summit, seen from behind, looking at the ridges ahead', ro: 'Darius pe un vârf de munte, văzut din spate, privind crestele din față' },
          caption: { en: 'The next ridge', ro: 'Următoarea creastă' },
        },
      ],
      link: { href: '/next', label: { en: 'What comes next', ro: 'Ce urmează' } },
    },
  ] satisfies JourneyChapter[],
}
