import RaceProgress from '@/components/RaceProgress/RaceProgress'
import Athletics from '@/sections/Athletics/Athletics'
import Bridge from '@/sections/Bridge/Bridge'
import Finish from '@/sections/Finish/Finish'
import Hero from '@/sections/Hero/Hero'
import Projects from '@/sections/Projects/Projects'

// The homepage is one 100 m race: start, drive phase, transition, top speed, finish.
// To reorder the page, reorder the sections below.
export default function Home() {
  return (
    <main>
      <Hero />
      <Athletics />
      <Bridge />
      <Projects />
      <Finish />
      <RaceProgress />
    </main>
  )
}
