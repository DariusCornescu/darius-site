import type { Metadata } from 'next'
import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import ProjectStory from '@/components/project/ProjectStory'
import { person, projects } from '@/lib/content'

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
  const next = projects[(index + 1) % projects.length]
  return <ProjectStory project={projects[index]} index={index} next={next} />
}

export default function ProjectPage({ params }: PageProps<'/projects/[slug]'>) {
  return (
    <Suspense fallback={<div style={{ minHeight: '100svh' }} />}>
      <Story params={params} />
    </Suspense>
  )
}
