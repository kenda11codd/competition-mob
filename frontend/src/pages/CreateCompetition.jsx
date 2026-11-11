import { useEffect, useState } from 'react'
import { copyForNewCompetition, getCompetition, listCompetitions, saveCompetition } from '../api/competitions.js'
import { formatDateRange, formatLongDate } from '../competitionStatus.js'
import {
  newCompetition,
  newRound,
  validateApplicant,
  validateBasics,
  validateCompetition,
  validateDates,
  validateJudging,
  validateRound,
  validateRoundBasics,
  validateRubric,
} from '../model.js'
import FieldListEditor from '../components/FieldListEditor.jsx'
import RoundPreview from '../components/RoundPreview.jsx'
import { ChoiceCards, FileUpload, Progress, Step, TextField } from '../components/ui.jsx'

const STEPS = ['Basics', 'Dates', 'Logo & rubric', 'Rounds', 'Review']
const STEP_INDEX = { basics: 0, dates: 1, uploads: 2, rounds: 3, round: 3, review: 4 }
const ROUND_SUBSTEPS = ['basics', 'applicant', 'judging', 'rubric']

// Guided setup for a new competition (or finishing a saved draft).
// Saves a draft after every step so organizers can leave and come back.
export default function CreateCompetition({ competitionId, onExit }) {
  const [competition, setCompetition] = useState(null)
  const [step, setStep] = useState(null) // 'start' | 'basics' | 'dates' | 'uploads' | 'rounds' | 'round' | 'review' | 'done'
  const [roundEdit, setRoundEdit] = useState(null) // { index, sub }
  const [showProblems, setShowProblems] = useState(false)
  const [preview, setPreview] = useState(null) // { index, audience }
  const [pastCompetitions, setPastCompetitions] = useState([])
  const [startChoice, setStartChoice] = useState('scratch')
  const [copySourceId, setCopySourceId] = useState(null)

  useEffect(() => {
    if (competitionId) {
      getCompetition(competitionId).then((c) => {
        setCompetition(c)
        const basicsDone = validateBasics(c).length === 0 && validateDates(c).length === 0
        setStep(basicsDone ? 'rounds' : 'basics')
      })
    } else {
      listCompetitions().then((all) => {
        const copyable = all.filter((c) => c.status !== 'draft' && c.rounds.length > 0)
        setPastCompetitions(copyable)
        setCompetition(newCompetition())
        setStep(copyable.length > 0 ? 'start' : 'basics')
      })
    }
  }, [competitionId])

  if (!competition || !step) return <p className="muted">Loading…</p>

  const update = (changes) => setCompetition((c) => ({ ...c, ...changes }))
  const updateRound = (index, changes) =>
    setCompetition((c) => ({ ...c, rounds: c.rounds.map((r, i) => (i === index ? { ...r, ...changes } : r)) }))

  function go(nextStep, extra = {}) {
    setShowProblems(false)
    setStep(nextStep)
    if ('roundEdit' in extra) setRoundEdit(extra.roundEdit)
    window.scrollTo({ top: 0 })
  }

  // Move forward only when the current step has no problems; save the draft as we go.
  function advance(problems, nextStep, extra) {
    if (problems.length > 0) {
      setShowProblems(true)
      return
    }
    saveCompetition(competition)
    go(nextStep, extra)
  }

  function saveAndExit() {
    saveCompetition(competition).then(onExit)
  }

  const progress = <Progress steps={STEPS} current={STEP_INDEX[step] ?? 0} />
  const exitLink = (
    <button className="pill ghost" onClick={saveAndExit}>
      Save and finish later
    </button>
  )
  const common = { progress, showProblems }

  // ---------- Start: from scratch or copy ----------
  if (step === 'start') {
    return (
      <Step
        title="How would you like to start?"
        lead="You can build a competition from scratch, or copy the setup of a past one and adjust it."
        onBack={onExit}
        backLabel="Back to your competitions"
        problems={startChoice === 'copy' && !copySourceId ? ['Choose which competition to copy.'] : []}
        showProblems={showProblems}
        onNext={() => {
          if (startChoice === 'copy') {
            if (!copySourceId) return setShowProblems(true)
            setCompetition(copyForNewCompetition(pastCompetitions.find((c) => c.id === copySourceId)))
          }
          go('basics')
        }}
      >
        <ChoiceCards
          label="How to start"
          value={startChoice}
          onChange={setStartChoice}
          options={[
            { value: 'scratch', title: 'Start from scratch', description: 'Set up everything step by step.' },
            { value: 'copy', title: 'Copy a past competition', description: 'Reuse its rounds and forms. You’ll set new dates.' },
          ]}
        />
        {startChoice === 'copy' && (
          <>
            <p className="sub-question">Which one?</p>
            <ChoiceCards
              label="Competition to copy"
              value={copySourceId}
              onChange={setCopySourceId}
              options={pastCompetitions.map((c) => ({
                value: c.id,
                title: c.name,
                description: `${c.rounds.length} round${c.rounds.length === 1 ? '' : 's'} · ${formatDateRange(c.startDate, c.endDate)}`,
              }))}
            />
          </>
        )}
      </Step>
    )
  }

  // ---------- Basics ----------
  if (step === 'basics') {
    return (
      <Step
        {...common}
        title="What’s your competition called?"
        lead="Applicants and judges will see this name and description."
        onBack={competitionId || pastCompetitions.length === 0 ? onExit : () => go('start')}
        problems={validateBasics(competition)}
        onNext={() => advance(validateBasics(competition), 'dates')}
        footerExtra={exitLink}
      >
        <TextField label="Competition name" value={competition.name} onChange={(name) => update({ name })} placeholder="e.g. Elevator Pitch Competition 2027" autoFocus />
        <TextField
          label="Description (optional)"
          hint="A sentence or two about what the competition is."
          value={competition.description}
          onChange={(description) => update({ description })}
          multiline
        />
      </Step>
    )
  }

  // ---------- Dates ----------
  if (step === 'dates') {
    return (
      <Step
        {...common}
        title="When does it run?"
        lead="The first and last day of the whole competition. You’ll set each round’s dates later."
        onBack={() => go('basics')}
        problems={validateDates(competition)}
        onNext={() => advance(validateDates(competition), 'uploads')}
        footerExtra={exitLink}
      >
        <div className="inline-inputs">
          <TextField label="Start date" type="date" value={competition.startDate} onChange={(startDate) => update({ startDate })} />
          <TextField label="End date" type="date" value={competition.endDate} onChange={(endDate) => update({ endDate })} />
        </div>
      </Step>
    )
  }

  // ---------- Logo & rubric ----------
  if (step === 'uploads') {
    return (
      <Step
        {...common}
        title="Add a logo and rubric"
        lead="Both are optional. The rubric is shown to judges in every round unless you give a round its own."
        onBack={() => go('dates')}
        onNext={() => advance([], 'rounds')}
        footerExtra={exitLink}
      >
        <FileUpload label="Logo" hint="An image (PNG, JPG, or SVG)." accept="image/*" kind="image" value={competition.logo} onChange={(logo) => update({ logo })} />
        <FileUpload label="Rubric" hint="A PDF judges will score against." accept="application/pdf" value={competition.rubric} onChange={(rubric) => update({ rubric })} />
      </Step>
    )
  }

  // ---------- Rounds overview ----------
  if (step === 'rounds') {
    const addRound = () => {
      const index = competition.rounds.length
      setCompetition((c) => ({ ...c, rounds: [...c.rounds, newRound(index)] }))
      go('round', { roundEdit: { index, sub: 'basics' } })
    }
    const removeRound = (index) => {
      const round = competition.rounds[index]
      if (!window.confirm(`Remove ${round.name || 'this round'}? Its forms will be deleted.`)) return
      const next = { ...competition, rounds: competition.rounds.filter((_, i) => i !== index) }
      setCompetition(next)
      saveCompetition(next)
    }
    const roundProblems = competition.rounds.some((r) => validateRound(r).length > 0) ? ['Finish every round before continuing.'] : []
    const hasRounds = competition.rounds.length > 0

    return (
      <>
        <Step
          {...common}
          title={hasRounds ? 'Your rounds' : 'Now, add your rounds'}
          lead={
            hasRounds
              ? 'Add another round, or continue when the list is complete. Rounds happen in this order.'
              : 'Each round has a form for applicants (or an information screen) and, if you like, a form for judges.'
          }
          onBack={() => go('uploads')}
          problems={roundProblems}
          onNext={hasRounds ? () => advance(roundProblems, 'review') : undefined}
          nextLabel="I’m done adding rounds"
          footerExtra={exitLink}
        >
          {hasRounds && (
            <ul className="competition-list">
              {competition.rounds.map((r, i) => (
                <RoundCard
                  key={r.id}
                  round={r}
                  index={i}
                  onEdit={() => go('round', { roundEdit: { index: i, sub: 'basics' } })}
                  onRemove={() => removeRound(i)}
                  onPreview={(audience) => setPreview({ index: i, audience })}
                />
              ))}
            </ul>
          )}
          <button className={hasRounds ? 'pill dark' : 'pill lime large'} onClick={addRound}>
            {hasRounds ? 'Add another round' : 'Add the first round'}
            <span className="pill-icon" aria-hidden="true">+</span>
          </button>
        </Step>
        {preview && (
          <RoundPreview
            competition={competition}
            round={competition.rounds[preview.index]}
            roundIndex={preview.index}
            audience={preview.audience}
            onClose={() => setPreview(null)}
          />
        )}
      </>
    )
  }

  // ---------- One round, one sub-step at a time ----------
  if (step === 'round') {
    const { index, sub } = roundEdit
    const round = competition.rounds[index]
    const subIndex = ROUND_SUBSTEPS.indexOf(sub)
    const label = `Round ${index + 1}`
    const roundProgress = (
      <>
        {progress}
        <p className="substep">
          {label} · step {subIndex + 1} of {ROUND_SUBSTEPS.length}
        </p>
      </>
    )
    const toSub = (s) => go('round', { roundEdit: { index, sub: s } })
    const back = subIndex === 0 ? () => go('rounds') : () => toSub(ROUND_SUBSTEPS[subIndex - 1])
    const roundCommon = { progress: roundProgress, showProblems, onBack: back, footerExtra: exitLink }

    if (sub === 'basics') {
      const problems = validateRoundBasics(round)
      return (
        <Step {...roundCommon} title={`${label}: name and dates`} lead="When applicants can start, and when they must be finished." problems={problems} onNext={() => advance(problems, 'round', { roundEdit: { index, sub: 'applicant' } })}>
          <TextField label="Round name" value={round.name} onChange={(name) => updateRound(index, { name })} placeholder="e.g. Written application" autoFocus />
          <div className="inline-inputs">
            <TextField label="Opens" type="date" value={round.opensAt} onChange={(opensAt) => updateRound(index, { opensAt })} />
            <TextField label="Due" hint="Applications lock after this day." type="date" value={round.dueAt} onChange={(dueAt) => updateRound(index, { dueAt })} />
          </div>
          {index > 0 && (
            <>
              <p className="sub-question">Who can take part?</p>
              <ChoiceCards
                label="Who can take part"
                value={round.eligibility}
                onChange={(eligibility) => updateRound(index, { eligibility })}
                options={[
                  { value: 'advanced', title: 'Only those who advanced', description: `Applicants who advanced from Round ${index}.` },
                  { value: 'everyone', title: 'Everyone', description: 'All applicants in the competition.' },
                ]}
              />
            </>
          )}
        </Step>
      )
    }

    if (sub === 'applicant') {
      const problems = validateApplicant(round)
      const setApplicant = (changes) => updateRound(index, { applicant: { ...round.applicant, ...changes } })
      const setInfo = (changes) => setApplicant({ info: { ...round.applicant.info, ...changes } })
      const earlierRounds = competition.rounds.slice(0, index).map((r, i) => ({ round: r, index: i }))
      return (
        <Step {...roundCommon} title={`${label}: what do applicants do?`} problems={problems} onNext={() => advance(problems, 'round', { roundEdit: { index, sub: 'judging' } })}>
          <ChoiceCards
            label="What applicants do"
            value={round.applicant.mode}
            onChange={(mode) => setApplicant({ mode })}
            options={[
              { value: 'form', title: 'Fill out a form', description: 'You choose the questions.' },
              { value: 'info', title: 'Just see information', description: 'For example, details for a live presentation.' },
            ]}
          />
          {round.applicant.mode === 'form' ? (
            <>
              <p className="sub-question">Build the applicant form</p>
              <FieldListEditor audience="applicant" fields={round.applicant.fields} onChange={(fields) => setApplicant({ fields })} earlierRounds={earlierRounds} />
            </>
          ) : (
            <>
              <TextField label="What should applicants see?" value={round.applicant.info.message} onChange={(message) => setInfo({ message })} multiline placeholder="e.g. Congratulations, you’re a finalist! Present your pitch live to the judges." />
              <div className="inline-inputs">
                <TextField label="Event date (optional)" type="date" value={round.applicant.info.eventDate} onChange={(eventDate) => setInfo({ eventDate })} />
                <TextField label="Location (optional)" value={round.applicant.info.location} onChange={(location) => setInfo({ location })} placeholder="e.g. Hoyt Lecture Room" />
              </div>
            </>
          )}
        </Step>
      )
    }

    if (sub === 'judging') {
      const problems = validateJudging(round)
      const setJudging = (changes) => updateRound(index, { judging: { ...round.judging, ...changes } })
      return (
        <Step {...roundCommon} title={`${label}: do judges evaluate it?`} problems={problems} onNext={() => advance(problems, 'round', { roundEdit: { index, sub: 'rubric' } })}>
          <ChoiceCards
            label="Judging"
            value={round.judging.enabled ? 'yes' : 'no'}
            onChange={(v) => setJudging({ enabled: v === 'yes' })}
            options={[
              { value: 'yes', title: 'Yes, judges evaluate it', description: 'You’ll build the judges’ form.' },
              { value: 'no', title: 'No judging this round', description: 'Judges have nothing to do.' },
            ]}
          />
          {round.judging.enabled && (
            <>
              <TextField label="Judging due" hint="Feedback is released to applicants all at once after this day." type="date" value={round.judging.dueAt} onChange={(dueAt) => setJudging({ dueAt })} className="narrow" />
              <p className="sub-question">Build the judge form</p>
              <FieldListEditor audience="judge" fields={round.judging.fields} onChange={(fields) => setJudging({ fields })} />
              <TextField
                label="How many applicants advance?"
                hint="Leave blank if no one advances from this round."
                type="number"
                min="1"
                value={round.judging.advanceCount}
                onChange={(advanceCount) => setJudging({ advanceCount })}
                className="narrow"
              />
            </>
          )}
        </Step>
      )
    }

    if (sub === 'rubric') {
      const compRubric = competition.rubric
      const mode = round.rubric ? 'own' : 'competition'
      return (
        <Step
          {...roundCommon}
          title={`${label}: which rubric?`}
          lead="Judges see the rubric next to their form."
          nextLabel={`Finish ${label}`}
          problems={validateRubric(round)}
          onNext={() => advance(validateRubric(round), 'rounds', { roundEdit: null })}
        >
          <ChoiceCards
            label="Rubric"
            value={mode}
            onChange={(v) => updateRound(index, { rubric: v === 'own' ? round.rubric ?? { name: '', url: null, pending: true } : null })}
            options={[
              compRubric
                ? { value: 'competition', title: 'Use the competition rubric', description: compRubric.name }
                : { value: 'competition', title: 'No rubric', description: 'You didn’t upload a competition rubric.' },
              { value: 'own', title: 'Upload a different one', description: 'Only for this round.' },
            ]}
          />
          {mode === 'own' && (
            <FileUpload
              label="Rubric for this round"
              accept="application/pdf"
              value={round.rubric?.pending ? null : round.rubric}
              onChange={(rubric) => updateRound(index, { rubric: rubric ?? { name: '', url: null, pending: true } })}
            />
          )}
        </Step>
      )
    }
  }

  // ---------- Review ----------
  if (step === 'review') {
    const problems = validateCompetition(competition)
    const create = () => {
      if (problems.length > 0) return setShowProblems(true)
      saveCompetition({ ...competition, status: 'ready' }).then(() => go('done'))
    }
    return (
      <Step {...common} title="Review and create" lead="Check everything below. You can change any part before creating the competition." onBack={() => go('rounds')} problems={problems} onNext={create} nextLabel="Create competition" footerExtra={exitLink}>
        <div className="review">
          <ReviewSection title="Basics" onChange={() => go('basics')}>
            <p className="review-strong">{competition.name}</p>
            {competition.description && <p className="muted">{competition.description}</p>}
          </ReviewSection>
          <ReviewSection title="Dates" onChange={() => go('dates')}>
            <p>{formatDateRange(competition.startDate, competition.endDate)}</p>
          </ReviewSection>
          <ReviewSection title="Logo & rubric" onChange={() => go('uploads')}>
            <div className="review-uploads">
              {competition.logo?.url && <img src={competition.logo.url} alt="Logo" className="file-thumb" />}
              <p>{competition.logo ? competition.logo.name : 'No logo'} · {competition.rubric ? competition.rubric.name : 'No rubric'}</p>
            </div>
          </ReviewSection>
          <ReviewSection title={`Rounds (${competition.rounds.length})`} onChange={() => go('rounds')}>
            <ol className="review-rounds">
              {competition.rounds.map((r) => (
                <li key={r.id}>
                  <span className="review-strong">{r.name}</span>
                  <span className="muted"> · {roundSummary(r)}</span>
                </li>
              ))}
            </ol>
          </ReviewSection>
        </div>
      </Step>
    )
  }

  // ---------- Done ----------
  return (
    <section className="step">
      <div className="card featured done-card">
        <div className="card-body">
          <h1 className="display">Your competition is ready.</h1>
          <p className="status">
            {competition.name} is set up. {competition.rounds[0]?.opensAt && `Round 1 opens ${formatLongDate(competition.rounds[0].opensAt)}.`}
          </p>
        </div>
      </div>
      <div className="step-footer">
        <button className="pill lime large" onClick={onExit}>
          Back to your competitions
          <span className="pill-icon" aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  )
}

function roundSummary(r) {
  const parts = []
  parts.push(r.opensAt && r.dueAt ? formatDateRange(r.opensAt, r.dueAt) : 'dates not set')
  parts.push(r.applicant.mode === 'info' ? 'information screen' : `${r.applicant.fields.length} applicant field${r.applicant.fields.length === 1 ? '' : 's'}`)
  parts.push(r.judging.enabled ? `judged (${r.judging.fields.length} field${r.judging.fields.length === 1 ? '' : 's'})` : 'no judging')
  if (r.judging.enabled && r.judging.advanceCount) parts.push(`${r.judging.advanceCount} advance`)
  if (r.eligibility === 'advanced') parts.push('advanced applicants only')
  return parts.join(' · ')
}

function RoundCard({ round, index, onEdit, onRemove, onPreview }) {
  const unfinished = validateRound(round).length > 0
  return (
    <li className={unfinished ? 'card featured' : 'card'}>
      <div className="card-body">
        <p className="card-dates">Round {index + 1}</p>
        <h2>{round.name || 'Untitled round'}</h2>
        <p className="status">{unfinished ? 'This round isn’t finished yet.' : roundSummary(round)}</p>
        <div className="card-actions">
          <button className="pill ghost small" onClick={() => onPreview('applicant')}>
            Preview as applicant
          </button>
          {round.judging.enabled && (
            <button className="pill ghost small" onClick={() => onPreview('judge')}>
              Preview as judge
            </button>
          )}
          <button className="pill ghost small" onClick={onRemove}>
            Remove
          </button>
        </div>
      </div>
      {unfinished ? (
        <button className="pill lime" onClick={onEdit}>
          Finish this round
          <span className="pill-icon" aria-hidden="true">→</span>
        </button>
      ) : (
        <button className="circle" onClick={onEdit} aria-label={`Edit ${round.name}`} title="Edit">
          ✎
        </button>
      )}
    </li>
  )
}

function ReviewSection({ title, onChange, children }) {
  return (
    <div className="review-section">
      <div className="review-head">
        <h2>{title}</h2>
        <button className="pill ghost small" onClick={onChange}>
          Change
        </button>
      </div>
      {children}
    </div>
  )
}
