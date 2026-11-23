import type { MetadataRoute } from 'next'
import { projects, site } from '@/content'

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: site.url, changeFrequency: 'monthly', priority: 1 },
    { url: `${site.url}/about`, changeFrequency: 'yearly', priority: 0.6 },
    ...projects.map(project => ({
      url: `${site.url}/projects/${project.slug}`,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
  ]
}
