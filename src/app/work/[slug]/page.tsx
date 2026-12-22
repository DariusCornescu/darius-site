import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getProjectBySlug, projects } from '@/content'
import ProjectDetailView from '@/views/ProjectDetailView'

// Every project is prerendered. An unknown address waits for the lookup instead of showing a
// fallback. In production its first request is still answered with status 200 (the page itself is
// the "not found" one, with noindex); the ones after it get 404.
export const instant = false

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: PageProps<'/work/[slug]'>): Promise<Metadata> {
  const { slug } = await params
  const project = getProjectBySlug(slug)
  if (!project) return { title: 'Project not found' }
  return { title: project.name, description: project.pitch.en }
}

export default async function ProjectPage({ params }: PageProps<'/work/[slug]'>) {
  const { slug } = await params
  const project = getProjectBySlug(slug)
  if (!project) notFound()
  return <ProjectDetailView project={project} />
}
