import StatusBar from '@/components/StatusBar/StatusBar'
import { projects } from '@/content'
import { withMediaStatus } from '@/content/projects/media'
import Direction from '@/sections/Direction/Direction'
import Finish from '@/sections/Finish/Finish'
import Hero from '@/sections/Hero/Hero'
import TrackRecord from '@/sections/TrackRecord/TrackRecord'
import Work from '@/sections/Work/Work'

// The homepage, still read as one 100 m race in the status bar: who I am, the
// work, where I'm heading, then contact. The athletics profile lives on /about.
// To reorder the page, reorder the sections below.
export default function Home() {
  return (
    <main>
      <Hero />
      <Work projects={projects.map(withMediaStatus)} />
      <Direction />
      <TrackRecord />
      <Finish />
      <StatusBar />
    </main>
  )
}
