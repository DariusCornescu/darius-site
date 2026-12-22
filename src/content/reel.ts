import type { Localized } from '@/i18n/types'
import reelData from './data/reel.json'
import { projects } from './projects'
import { isVisible } from './ring'

export type ReelGroup = 'work' | 'next' | 'about'
export type ReelArtName = 'medos' | 'asmm' | 'listmanager' | 'dermalens' | 'intent'

// One card on the homepage ring. A card shows a drawn motif (`art`), a photo
// (`image`) or, once a clip exists, a short muted preview (`video`) over the photo.
// A linked card with none of them shows its text alone.
// `href` is a page of this site or a full address (a TikTok or YouTube clip, an article).
export type ReelCard = {
  id: string
  group: ReelGroup
  kicker: Localized<string>
  title: Localized<string>
  label: Localized<string>
  pill: Localized<string>
  href?: string
  art?: ReelArtName
  image?: string
  video?: string
}

// How the ring is stored in data/reel.json, which the admin panel edits:
// a project by slug, an empty video slot, or a card written out in full.
// A slot keeps a place for a clip that does not exist yet: the panel lists it, visitors never see it.
export type ReelProjectEntry = { project: string; title: string; art?: ReelArtName; group: ReelGroup }
export type ReelSlotEntry = { slot: string }
export type ReelEntry = ReelProjectEntry | ReelSlotEntry | ReelCard

const same = (text: string): Localized<string> => ({ en: text, ro: text })

function projectCard({ project: slug, title, art, group }: ReelProjectEntry): ReelCard | null {
  const project = projects.find((p) => p.slug === slug)
  // A project removed after it was put on the ring simply drops off it.
  if (!project) return null
  return {
    id: slug,
    group,
    kicker: group === 'next' ? { en: 'Research', ro: 'Cercetare' } : { en: 'Work', ro: 'Proiect' },
    title: same(title),
    label: project.kicker,
    pill: { en: project.headlineMetric, ro: project.headlineMetricRo ?? project.headlineMetric },
    href: `/work/${slug}`,
    art,
    image: art ? undefined : project.cover.exists ? project.cover.src : undefined,
  }
}

export const reelCards: ReelCard[] = (reelData as ReelEntry[]).flatMap((entry) => {
  if (!isVisible(entry) || 'slot' in entry) return []
  return 'project' in entry ? (projectCard(entry) ?? []) : entry
})

export type SentencePart = { text: string; href?: string; group?: ReelGroup }

// The homepage sentence doubles as the menu: each linked phrase opens one page
// and highlights its cards on the ring.
export const homeSentence: Localized<SentencePart[]> = {
  en: [
    { text: 'I build solutions people can rely on, from ' },
    { text: 'products at KlusAI', href: '/work', group: 'work' },
    { text: ' to research in ' },
    { text: 'computer vision for medicine', href: '/next', group: 'next' },
    { text: '.' },
  ],
  ro: [
    { text: 'Construiesc soluții de încredere, de la ' },
    { text: 'produsele KlusAI', href: '/work', group: 'work' },
    { text: ' până la cercetare în ' },
    { text: 'computer vision pentru medicină', href: '/next', group: 'next' },
    { text: '.' },
  ],
}

export type HomeStat = { value: Localized<string>; label: Localized<string> }

export const homeStats: HomeStat[] = [
  // MedOS, asmm.ro and ListManager.
  { value: same('3'), label: { en: 'Products shipped', ro: 'Produse livrate' } },
  { value: { en: 'MSc', ro: 'Master' }, label: { en: 'In AI, University of Bucharest', ro: 'În AI, Universitatea din București' } },
  // From the first training at CSȘ Ploiești in 2013 to the last race for CSU Cluj-Napoca in 2024.
  { value: same('11'), label: { en: 'Years on the track', ro: 'Ani de atletism' } },
]
