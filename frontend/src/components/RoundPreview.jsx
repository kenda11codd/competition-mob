import { useState } from 'react'
import { TEAM_MEMBER_FIELDS, VOICE_FORMATS, formatPercent, newTeamMember, scoreWeights } from '../model.js'
import { formatLongDate } from '../competitionStatus.js'
import { FileUpload, ScoreSlider, WordLimitInput } from './ui.jsx'

// Shows a round exactly as an applicant or judge would see it.
// audience: 'applicant' | 'judge'
export default function RoundPreview({ competition, round, roundIndex, audience, onClose }) {
  return (
    <div className="preview-overlay" role="dialog" aria-modal="true" aria-label={`Preview as ${audience}`}>
      <div className="preview-banner">
        <span>
          Preview: what {audience === 'judge' ? 'a judge' : 'an applicant'} sees in Round {roundIndex + 1}
        </span>
        <button className="pill lime" onClick={onClose}>
          Close preview
        </button>
      </div>
      <div className="preview-page">
        {audience === 'applicant' ? (
          <ApplicantView competition={competition} round={round} roundIndex={roundIndex} />
        ) : (
          <JudgeView competition={competition} round={round} />
        )}
      </div>
    </div>
  )
}

function ApplicantView({ competition, round, roundIndex }) {
  const findCarrySource = (carry) => {
    const sourceIndex = competition.rounds.findIndex((r) => r.id === carry.roundId)
    return sourceIndex === -1 ? null : `Round ${sourceIndex + 1}`
  }

  return (
    <div className="container narrow-page">
      <p className="card-dates">{competition.name}</p>
      <h1 className="display">{round.name}</h1>

      {round.applicant.mode === 'info' ? (
        <div className="card featured info-card">
          <div className="card-body">
            <p className="info-message">{round.applicant.info.message || 'Your information message will appear here.'}</p>
            {round.applicant.info.eventDate && <p className="status">When: {formatLongDate(round.applicant.info.eventDate)}</p>}
            {round.applicant.info.location && <p className="status">Where: {round.applicant.info.location}</p>}
          </div>
        </div>
      ) : (
        <>
          <p className="lead">{round.dueAt ? `Due ${formatLongDate(round.dueAt)}. You can make changes until then.` : 'Due date not set yet.'}</p>
          <div className="preview-form">
            {round.applicant.fields.map((f) => (
              <PreviewField key={f.id} field={f} carryNote={f.carryFrom ? `Filled in from your ${findCarrySource(f.carryFrom) ?? 'earlier'} answer. Update it if anything changed.` : null} />
            ))}
          </div>
          <button className="pill lime large" disabled>
            Submit Round {roundIndex + 1}
            <span className="pill-icon" aria-hidden="true">→</span>
          </button>
        </>
      )}
    </div>
  )
}

function JudgeView({ competition, round }) {
  const rubric = round.rubric && !round.rubric.pending ? round.rubric : competition.rubric
  const weights = scoreWeights(round.judging.fields)
  if (!round.judging.enabled) {
    return (
      <div className="container narrow-page">
        <h1 className="display">No judging</h1>
        <p className="lead">Judges have nothing to do in this round.</p>
      </div>
    )
  }
  return (
    <div className="judge-layout">
      <section className="judge-pane">
        <h2>Rubric</h2>
        {rubric ? (
          rubric.url ? (
            <iframe title="Rubric" src={rubric.url} className="rubric-frame" />
          ) : (
            <p className="muted">{rubric.name} (the PDF will display here)</p>
          )
        ) : (
          <p className="muted">No rubric uploaded.</p>
        )}
      </section>
      <section className="judge-pane">
        <h2>Your evaluation</h2>
        <p className="muted">{round.judging.dueAt ? `Due ${formatLongDate(round.judging.dueAt)}` : 'Due date not set yet'}</p>
        <div className="preview-form">
          {round.judging.fields.map((f) => (
            <PreviewField
              key={f.id}
              field={f}
              tag={f.visibility === 'private' ? 'Organizers only' : 'Applicant sees this'}
              weightNote={weights.scored.length > 1 && f.type === 'score' ? `Worth ${formatPercent(weights.shares[f.id])} of the total score` : null}
            />
          ))}
        </div>
      </section>
    </div>
  )
}

function PreviewField({ field, carryNote, tag, weightNote }) {
  const [score, setScore] = useState(null)
  let input
  switch (field.type) {
    case 'long_text':
      input = <WordLimitInput multiline maxWords={field.maxWords} label={field.label} />
      break
    case 'short_text':
      input = <WordLimitInput maxWords={field.maxWords} label={field.label} />
      break
    case 'number':
      input = <input type="number" />
      break
    case 'date':
      input = <input type="date" />
      break
    case 'email':
      input = <input type="email" placeholder="name@school.edu" />
      break
    case 'link':
      input = <input type="url" placeholder="https://" />
      break
    case 'choice':
      input = <ChoiceInput field={field} />
      break
    case 'yes_no':
      input = (
        <div className="choice-pills">
          {['Yes', 'No'].map((o) => (
            <label key={o} className="choice-pill">
              <input type="radio" name={field.id} /> {o}
            </label>
          ))}
        </div>
      )
      break
    case 'file':
      input = <PreviewFileUpload field={field} />
      break
    case 'team':
      input = <TeamMembersInput field={field} />
      break
    case 'score':
      input = <ScoreSlider min={field.scale.min} max={field.scale.max} value={score} onChange={setScore} label={field.label} />
      break
    case 'feedback':
      input = (
        <>
          <WordLimitInput multiline maxWords={field.maxWords} label={field.label} placeholder="Type your feedback…" />
          <button className="pill ghost small" type="button">
            🎙 Record by voice instead
          </button>
          <p className="input-hint">Or upload a recording ({VOICE_FORMATS.join(', ')}).</p>
        </>
      )
      break
    default:
      input = <input type="text" />
  }

  return (
    <div className="input-group">
      <span className="group-label">
        {field.label || 'Untitled field'}
        {!field.required && <span className="muted"> (optional)</span>}
        {tag && <span className="type-tag subtle">{tag}</span>}
      </span>
      {weightNote && <p className="input-hint">{weightNote}</p>}
      {field.helpText && <p className="input-hint">{field.helpText}</p>}
      {carryNote && <p className="carry-note">{carryNote}</p>}
      {input}
    </div>
  )
}

// One row per team member. Starts with a single row; applicants add more up to
// the organizer's limit (if any) and can remove any row except the last one.
function TeamMembersInput({ field }) {
  const [members, setMembers] = useState(() => [newTeamMember()])
  const max = field.maxMembers === '' ? Infinity : Number(field.maxMembers)
  const canAdd = members.length < max

  const update = (id, key, value) => setMembers(members.map((m) => (m.id === id ? { ...m, [key]: value } : m)))

  return (
    <div className="team-members">
      {members.map((member, i) => (
        <div key={member.id} className="team-member" role="group" aria-label={`Team member ${i + 1}`}>
          <div className="team-member-head">
            <span className="team-member-title">Team member {i + 1}</span>
            {members.length > 1 && (
              <button
                type="button"
                className="circle small"
                onClick={() => setMembers(members.filter((m) => m.id !== member.id))}
                aria-label={`Remove team member ${i + 1}`}
                title="Remove"
              >
                ×
              </button>
            )}
          </div>
          <div className="team-member-grid">
            {TEAM_MEMBER_FIELDS.map((col) => (
              <label key={col.key} className="team-member-input">
                <span>{col.label}</span>
                <input
                  type={col.inputType}
                  value={member[col.key]}
                  placeholder={col.placeholder}
                  onChange={(e) => update(member.id, col.key, e.target.value)}
                />
              </label>
            ))}
          </div>
        </div>
      ))}
      {canAdd ? (
        <button type="button" className="pill ghost small" onClick={() => setMembers([...members, newTeamMember()])}>
          + Add a team member
        </button>
      ) : (
        <p className="input-hint">Teams can have up to {max} {max === 1 ? 'member' : 'members'}.</p>
      )}
    </div>
  )
}

// Radio pills for the organizer's choices, plus an optional "Other" pill that
// reveals a text box for the applicant's own answer.
function ChoiceInput({ field }) {
  const [selected, setSelected] = useState(null)
  const [otherText, setOtherText] = useState('')
  const choices = field.options.filter((o) => o.trim())

  return (
    <>
      <div className="choice-pills">
        {choices.map((o) => (
          <label key={o} className="choice-pill">
            <input type="radio" name={field.id} checked={selected === o} onChange={() => setSelected(o)} /> {o}
          </label>
        ))}
        {field.allowOther && (
          <label className="choice-pill">
            <input type="radio" name={field.id} checked={selected === OTHER} onChange={() => setSelected(OTHER)} /> Other
          </label>
        )}
      </div>
      {field.allowOther && selected === OTHER && (
        <input
          type="text"
          value={otherText}
          onChange={(e) => setOtherText(e.target.value)}
          placeholder="Type your answer"
          aria-label={`${field.label || 'Choice'}: other answer`}
          autoFocus
        />
      )}
    </>
  )
}

const OTHER = '__other__'

// A working upload so organizers can try it. Files stay in the browser
// (no file storage chosen yet).
function PreviewFileUpload({ field }) {
  const [file, setFile] = useState(null)
  return <FileUpload ariaLabel={field.label || 'Upload a file'} value={file} onChange={setFile} />
}
