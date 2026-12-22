import type { MetadataRoute } from 'next'
import { projects, site } from '@/content'

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: site.url, priority: 1 },
    { url: `${site.url}/work`, priority: 0.9 },
    ...projects.map((p) => ({ url: `${site.url}/work/${p.slug}`, priority: 0.8 })),
    { url: `${site.url}/about`, priority: 0.8 },
    { url: `${site.url}/next`, priority: 0.7 },
  ]
}
