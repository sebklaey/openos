import Nav from '@/sections/Nav'
import Hero from '@/sections/Hero'
import DemoTour from '@/sections/DemoTour'
import LiveConsole from '@/sections/LiveConsole'
import Pillars from '@/sections/Pillars'
import Audience from '@/sections/Audience'
import Privacy from '@/sections/Privacy'
import Signals from '@/sections/Signals'
import Integration from '@/sections/Integration'
import LoginWithOpenOS from '@/sections/LoginWithOpenOS'
import Verification from '@/sections/Verification'
import Licensing from '@/sections/Licensing'
import Footer from '@/sections/Footer'

export default function Home() {
  return (
    <div className="min-h-dvh bg-background">
      <Nav />
      <main>
        <Hero />
        <DemoTour />
        <LiveConsole />
        <Pillars />
        <Audience />
        <Privacy />
        <Signals />
        <Integration />
        <LoginWithOpenOS />
        <Verification />
        <Licensing />
      </main>
      <Footer />
    </div>
  )
}
