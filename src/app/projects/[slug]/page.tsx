import type { Metadata } from 'next'
import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { person, projects } from '@/content'
import { withMediaStatus } from '@/content/projects/media'
import ProjectStory from '@/sections/ProjectStory/ProjectStory'

export function generateStaticParams() {
  return projects.map(project => ({ slug: project.slug }))
}

export async function generateMetadata({ params }: PageProps<'/projects/[slug]'>): Promise<Metadata> {
  const { slug } = await params
  const project = projects.find(p => p.slug === slug)
  return project ? { title: `${project.name} · ${person.name}`, description: project.pitch } : {}
}

async function Story({ params }: { params: PageProps<'/projects/[slug]'>['params'] }) {
  const { slug } = await params
  const index = projects.findIndex(p => p.slug === slug)
  if (index === -1) notFound()
  const { slug: nextSlug, name, accent } = projects[(index + 1) % projects.length]
  return <ProjectStory project={withMediaStatus(projects[index])} index={index} next={{ slug: nextSlug, name, accent }} />
}

export default function ProjectPage({ params }: PageProps<'/projects/[slug]'>) {
  return (
    <Suspense fallback={<div style={{ minHeight: '100svh' }} />}>
      <Story params={params} />
    </Suspense>
  )
}
