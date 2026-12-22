import type { Metadata } from 'next'
import ProjectMissingView from '@/views/ProjectMissingView'

export const metadata: Metadata = { title: 'Project not found', alternates: { canonical: null } }

export default function ProjectNotFound() {
  return <ProjectMissingView />
}
