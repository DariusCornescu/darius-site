import Hero from '@/components/home/Hero'
import Athletics from '@/components/home/Athletics'
import Bridge from '@/components/home/Bridge'
import Projects from '@/components/home/Projects'
import Finish from '@/components/home/Finish'
import RaceProgress from '@/components/RaceProgress'

// The homepage is one 100 m race: start, drive phase, transition, top speed, finish.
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
