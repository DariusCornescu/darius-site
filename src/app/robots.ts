import type { MetadataRoute } from 'next'
import { site } from '@/content'

export default function robots(): MetadataRoute.Robots {
  // /admin is left out: its noindex tag only works where a crawler may read the page.
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/'] },
    sitemap: `${site.url}/sitemap.xml`,
  }
}
