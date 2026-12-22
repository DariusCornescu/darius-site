import { permanentRedirect } from 'next/navigation'
import { projects } from '@/content'

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }))
}

export default async function LegacyProjectRedirect({ params }: PageProps<'/projects/[slug]'>) {
  const { slug } = await params
  permanentRedirect(`/work/${slug}`)
}
