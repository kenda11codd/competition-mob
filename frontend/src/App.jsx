import { useState } from 'react'
import OrganizerHome from './pages/OrganizerHome.jsx'
import CreateCompetition from './pages/CreateCompetition.jsx'
import './styles/global.css'
import './styles/setup.css'

// Login is skipped for now: the app opens as a signed-in organizer.
// Simple view switching until real routing is needed.
export default function App() {
  const [view, setView] = useState({ name: 'home' })
  const goHome = () => {
    setView({ name: 'home' })
    window.scrollTo({ top: 0 })
  }

  return (
    <>
      <header className="app-header">
        <button className="brand" onClick={goHome}>
          <span className="brand-mark" aria-hidden="true" />
          Competition Mob
        </button>
      </header>
      <main className="container">
        {view.name === 'home' && (
          <OrganizerHome
            onCreate={() => setView({ name: 'create' })}
            onOpen={(competition) =>
              setView(competition.status === 'draft' ? { name: 'create', competitionId: competition.id } : { name: 'competition', competition })
            }
          />
        )}
        {view.name === 'create' && <CreateCompetition key={view.competitionId ?? 'new'} competitionId={view.competitionId} onExit={goHome} />}
        {view.name === 'competition' && <ComingSoon title={view.competition.name} onBack={goHome} />}
      </main>
    </>
  )
}

function ComingSoon({ title, onBack }) {
  return (
    <section>
      <button className="circle back" onClick={onBack} aria-label="Back to your competitions">
        ←
      </button>
      <h1 className="display">{title}</h1>
      <p className="lead">This screen hasn’t been built yet.</p>
    </section>
  )
}
