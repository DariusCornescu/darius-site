import { capabilities, education, person, site } from '@/content'
import HomeView from '@/views/HomeView'

const university = (degree: (typeof education)[number]) => ({
  '@type': 'CollegeOrUniversity',
  name: degree.institution.en,
})
const degrees = education.filter((entry) => ['MSc', 'BSc'].includes(entry.degree.en))

const personId = `${site.url}/#person`
const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${site.url}/#website`,
      url: site.url,
      name: person.name,
      inLanguage: ['en', 'ro'],
      publisher: { '@id': personId },
    },
    {
      '@type': 'Person',
      '@id': personId,
      name: person.name,
      alternateName: person.fullName,
      url: site.url,
      description: person.intro.en,
      jobTitle: 'AI Engineer',
      worksFor: { '@type': 'Organization', name: 'KlusAI' },
      affiliation: degrees.filter((entry) => entry.current).map(university),
      alumniOf: degrees.filter((entry) => !entry.current).map(university),
      homeLocation: { '@type': 'Place', name: person.location.en },
      knowsAbout: capabilities.map((capability) => capability.title.en),
      sameAs: person.links.map((link) => link.href),
    },
  ],
}

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        // Escaping "<" keeps edited content from closing the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }}
      />
      <HomeView />
    </>
  )
}
