import { useState } from 'react'
import { APPLICANT_FIELD_TYPES, JUDGE_FIELD_TYPES, TEAM_MEMBER_FIELDS, TEXT_TYPES, VOICE_FORMATS, fieldTypeLabel, formatPercent, newField, scoreWeights } from '../model.js'
import { ScoreSlider, TextField } from './ui.jsx'

// Builds a list of form fields. audience: 'applicant' | 'judge'.
// earlierRounds: [{ round, index }] used for carry-forward (applicant only).
export default function FieldListEditor({ fields, onChange, audience, earlierRounds = [] }) {
  const [picking, setPicking] = useState(fields.length === 0)
  const types = audience === 'judge' ? JUDGE_FIELD_TYPES : APPLICANT_FIELD_TYPES
  const weights = scoreWeights(fields)

  const update = (id, changes) => onChange(fields.map((f) => (f.id === id ? { ...f, ...changes } : f)))
  const remove = (id) => onChange(fields.filter((f) => f.id !== id))
  const move = (index, delta) => {
    const next = [...fields]
    const [item] = next.splice(index, 1)
    next.splice(index + delta, 0, item)
    onChange(next)
  }
  const add = (type) => {
    onChange([...fields, newField(type, audience)])
    setPicking(false)
  }

  return (
    <div className="field-list">
      {fields.map((field, i) => (
        <FieldCard
          key={field.id}
          field={field}
          index={i}
          count={fields.length}
          audience={audience}
          earlierRounds={earlierRounds}
          weights={weights}
          onChange={(changes) => update(field.id, changes)}
          onRemove={() => remove(field.id)}
          onMove={(delta) => move(i, delta)}
        />
      ))}

      {weights.scored.length > 1 && <WeightSummary weights={weights} />}

      {picking ? (
        <div className="type-picker">
          <p className="type-picker-title">{fields.length === 0 ? 'What should the first field be?' : 'What kind of field?'}</p>
          <div className="type-grid">
            {types.map((t) => (
              <button key={t.type} className="type-chip" onClick={() => add(t.type)}>
                <span className="type-chip-label">{t.label}</span>
                <span className="type-chip-hint">{t.hint}</span>
              </button>
            ))}
          </div>
          {fields.length > 0 && (
            <button className="pill ghost small" onClick={() => setPicking(false)}>
              Cancel
            </button>
          )}
        </div>
      ) : (
        <button className="pill dark" onClick={() => setPicking(true)}>
          Add a field
          <span className="pill-icon" aria-hidden="true">+</span>
        </button>
      )}
    </div>
  )
}

function FieldCard({ field, index, count, audience, earlierRounds, weights, onChange, onRemove, onMove }) {
  const carryOptions = earlierRounds.flatMap(({ round, index: ri }) =>
    round.applicant.mode === 'form'
      ? round.applicant.fields.map((f) => ({
          value: `${round.id}::${f.id}`,
          label: `Round ${ri + 1} (${round.name}) › ${f.label || 'Untitled field'}`,
        }))
      : [],
  )
  const carryValue = field.carryFrom ? `${field.carryFrom.roundId}::${field.carryFrom.fieldId}` : ''

  return (
    <div className="field-card">
      <div className="field-card-head">
        <span className="type-tag">{fieldTypeLabel(field.type)}</span>
        <div className="field-card-actions">
          <button className="circle small" disabled={index === 0} onClick={() => onMove(-1)} aria-label="Move field up" title="Move up">
            ↑
          </button>
          <button className="circle small" disabled={index === count - 1} onClick={() => onMove(1)} aria-label="Move field down" title="Move down">
            ↓
          </button>
          <button className="circle small" onClick={onRemove} aria-label="Remove field" title="Remove">
            ×
          </button>
        </div>
      </div>

      <TextField
        label={audience === 'judge' ? 'What should judges answer?' : 'What should applicants answer?'}
        value={field.label}
        onChange={(label) => onChange({ label })}
        placeholder={field.type === 'score' ? 'e.g. Strength of idea' : field.type === 'team' ? 'e.g. Your team' : 'e.g. Product name'}
        autoFocus={!field.label}
      />
      <TextField label="Instructions (optional)" value={field.helpText} onChange={(helpText) => onChange({ helpText })} placeholder="Shown under the question" />

      {TEXT_TYPES.includes(field.type) && (
        <TextField
          label="Word limit (optional)"
          type="number"
          min="1"
          value={field.maxWords}
          onChange={(maxWords) => onChange({ maxWords })}
          placeholder="No limit"
          className="narrow"
        />
      )}

      {field.type === 'choice' && (
        <>
          <ChoiceOptions options={field.options} onChange={(options) => onChange({ options })} />
          <div className="toggle-row">
            <SegmentedToggle
              label="Add an “Other” choice?"
              value={field.allowOther ? 'yes' : 'no'}
              onChange={(v) => onChange({ allowOther: v === 'yes' })}
              options={[
                { value: 'no', label: 'No' },
                { value: 'yes', label: 'Yes, let them type it' },
              ]}
            />
          </div>
        </>
      )}

      {field.type === 'score' && (
        <div className="score-setup">
          <div className="inline-inputs">
            <TextField label="Lowest score" type="number" value={field.scale.min} onChange={(min) => onChange({ scale: { ...field.scale, min } })} className="narrow" />
            <TextField label="Highest score" type="number" value={field.scale.max} onChange={(max) => onChange({ scale: { ...field.scale, max } })} className="narrow" />
            <TextField
              label="Weight (% of total score)"
              type="number"
              min="0"
              max="100"
              value={field.weight ?? ''}
              onChange={(weight) => onChange({ weight })}
              placeholder={weights.custom ? '' : `${formatPercent(weights.shares[field.id] ?? 100)} (equal)`}
              className="narrow"
            />
          </div>
          {Number(field.scale.max) > Number(field.scale.min) && (
            <div className="preview-inline">
              <p className="input-hint">Judges will see:</p>
              <ScoreSlider min={field.scale.min} max={field.scale.max} label="Score preview" />
            </div>
          )}
        </div>
      )}

      {field.type === 'team' && (
        <div className="team-setup">
          <p className="input-hint">
            Applicants fill in one row per team member: {TEAM_MEMBER_FIELDS.map((c) => c.label).join(', ')}. They start with one row and can
            add more.
          </p>
          <TextField
            label="Most team members (optional)"
            type="number"
            min="1"
            value={field.maxMembers}
            onChange={(maxMembers) => onChange({ maxMembers })}
            placeholder="No limit"
            className="narrow"
          />
        </div>
      )}

      {field.type === 'feedback' && (
        <p className="input-hint">Judges can type this or record it by voice ({VOICE_FORMATS.join(', ')}).</p>
      )}

      {audience === 'applicant' && carryOptions.length > 0 && (
        <div className="input-group">
          <label htmlFor={`${field.id}-carry`}>Pre-fill from an earlier round?</label>
          <p className="input-hint">Applicants will see their earlier answer and can update it.</p>
          <select
            id={`${field.id}-carry`}
            value={carryValue}
            onChange={(e) => {
              const [roundId, fieldId] = e.target.value.split('::')
              onChange({ carryFrom: e.target.value ? { roundId, fieldId } : null })
            }}
          >
            <option value="">No, start blank</option>
            {carryOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="toggle-row">
        <SegmentedToggle
          label="Required?"
          value={field.required ? 'yes' : 'no'}
          onChange={(v) => onChange({ required: v === 'yes' })}
          options={[
            { value: 'yes', label: 'Required' },
            { value: 'no', label: 'Optional' },
          ]}
        />
        {audience === 'judge' && (
          <SegmentedToggle
            label="Who sees the answer?"
            value={field.visibility}
            onChange={(visibility) => onChange({ visibility })}
            options={[
              { value: 'shared', label: 'Applicant sees it' },
              { value: 'private', label: 'Organizers only' },
            ]}
          />
        )}
      </div>
    </div>
  )
}

function ChoiceOptions({ options, onChange }) {
  const set = (i, value) => onChange(options.map((o, j) => (j === i ? value : o)))
  return (
    <div className="input-group">
      <span className="group-label">Choices</span>
      {options.map((option, i) => (
        <div key={i} className="option-row">
          <input value={option} onChange={(e) => set(i, e.target.value)} placeholder={`Choice ${i + 1}`} aria-label={`Choice ${i + 1}`} />
          {options.length > 2 && (
            <button className="circle small" onClick={() => onChange(options.filter((_, j) => j !== i))} aria-label={`Remove choice ${i + 1}`}>
              ×
            </button>
          )}
        </div>
      ))}
      <button className="pill ghost small" onClick={() => onChange([...options, ''])}>
        + Add a choice
      </button>
    </div>
  )
}

function SegmentedToggle({ label, value, onChange, options }) {
  return (
    <div className="segmented-group">
      <span className="group-label">{label}</span>
      <div className="segmented" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button key={o.value} role="radio" aria-checked={value === o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

// One plain sentence about how the score questions add up.
function WeightSummary({ weights }) {
  const { scored, custom, total, shares } = weights
  if (!custom) {
    return (
      <p className="weight-summary">
        All {scored.length} score questions count equally ({formatPercent(100 / scored.length)} each). Enter weights to change this.
      </p>
    )
  }
  const ok = Math.abs(total - 100) < 0.01
  const parts = scored.map((f) => formatPercent(shares[f.id])).join(' + ')
  return (
    <p className={`weight-summary${ok ? ' ok' : ' off'}`}>
      {ok ? `Weights: ${parts} = 100%.` : `Weights add up to ${formatPercent(total)}. They need to add up to 100%.`}
    </p>
  )
}
