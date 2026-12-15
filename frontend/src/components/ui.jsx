// Small shared building blocks for guided, one-step-at-a-time screens.

import { useId, useRef, useState } from 'react'

// Layout for one step: progress, a big question, a short explanation,
// the step's content, and one obvious way forward.
export function Step({ progress, title, lead, children, onBack, backLabel = 'Back', onNext, nextLabel = 'Continue', problems = [], showProblems = false, footerExtra }) {
  return (
    <section className="step">
      {progress}
      {onBack && (
        <button className="circle back" onClick={onBack} aria-label={backLabel} title={backLabel}>
          ←
        </button>
      )}
      <h1 className="display step-title">{title}</h1>
      {lead && <p className="lead">{lead}</p>}
      <div className="step-body">{children}</div>
      {showProblems && problems.length > 0 && <Problems problems={problems} />}
      {onNext && (
        <div className="step-footer">
          <button className="pill lime large" onClick={onNext}>
            {nextLabel}
            <span className="pill-icon" aria-hidden="true">→</span>
          </button>
          {footerExtra}
        </div>
      )}
    </section>
  )
}

export function Progress({ steps, current }) {
  return (
    <ol className="progress" aria-label="Setup progress">
      {steps.map((label, i) => (
        <li key={label} className={i < current ? 'done' : i === current ? 'current' : ''} aria-current={i === current ? 'step' : undefined}>
          <span className="progress-dot" aria-hidden="true">{i < current ? '✓' : i + 1}</span>
          <span className="progress-label">{label}</span>
        </li>
      ))}
    </ol>
  )
}

export function Problems({ problems }) {
  return (
    <div className="problems" role="alert">
      <p>Before you continue:</p>
      <ul>
        {problems.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </div>
  )
}

export function TextField({ label, hint, value, onChange, multiline = false, type = 'text', placeholder, autoFocus, ...rest }) {
  const id = useId()
  const Input = multiline ? 'textarea' : 'input'
  return (
    <div className="input-group">
      <label htmlFor={id}>{label}</label>
      {hint && <p className="input-hint">{hint}</p>}
      <Input
        id={id}
        type={multiline ? undefined : type}
        value={value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        rows={multiline ? 4 : undefined}
        onChange={(e) => onChange(e.target.value)}
        {...rest}
      />
    </div>
  )
}

// Big, round "this or that" options. Use for 2–3 choices instead of a dropdown.
export function ChoiceCards({ value, onChange, options, label }) {
  return (
    <div className="choice-cards" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          className={value === o.value ? 'choice-card selected' : 'choice-card'}
          onClick={() => onChange(o.value)}
        >
          <span className="choice-check" aria-hidden="true">{value === o.value ? '✓' : ''}</span>
          <span className="choice-title">{o.title}</span>
          {o.description && <span className="choice-desc">{o.description}</span>}
        </button>
      ))}
    </div>
  )
}

// File picker held in memory (no storage service yet). value: { name, url } | null
// label can be left out when the surrounding form already shows one (pass ariaLabel).
export function FileUpload({ label, ariaLabel, hint, accept, value, onChange, kind = 'file' }) {
  const inputRef = useRef(null)
  const id = useId()

  function handleFile(file) {
    if (!file) return
    if (value?.url) URL.revokeObjectURL(value.url)
    onChange({ name: file.name, url: URL.createObjectURL(file) })
  }

  return (
    <div className="input-group">
      {label && <label htmlFor={id}>{label}</label>}
      {hint && <p className="input-hint">{hint}</p>}
      <input id={id} ref={inputRef} type="file" accept={accept} aria-label={ariaLabel} hidden onChange={(e) => handleFile(e.target.files[0])} />
      {value ? (
        <div className="file-chosen">
          {kind === 'image' && value.url ? (
            <img src={value.url} alt="" className="file-thumb" />
          ) : (
            <span className="file-badge" aria-hidden="true">{fileExtension(value.name)}</span>
          )}
          <span className="file-name">{value.name}</span>
          <button className="pill ghost small" onClick={() => inputRef.current.click()}>
            Replace
          </button>
          <button className="pill ghost small" onClick={() => onChange(null)}>
            Remove
          </button>
        </div>
      ) : (
        <button
          className="file-drop"
          onClick={() => inputRef.current.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            handleFile(e.dataTransfer.files[0])
          }}
        >
          <span className="file-drop-icon" aria-hidden="true">+</span>
          Choose a file or drop it here
        </button>
      )}
    </div>
  )
}

function fileExtension(name) {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1).toUpperCase().slice(0, 4) : 'FILE'
}

export function countWords(text) {
  const trimmed = text.trim()
  return trimmed ? trimmed.split(/\s+/).length : 0
}

// Text input with a live word count. When there's a limit, the count turns into
// a warning once it's exceeded. Uncontrolled unless value/onChange are passed.
export function WordLimitInput({ multiline = false, maxWords, label, placeholder, value, onChange }) {
  const [draft, setDraft] = useState('')
  const text = value ?? draft
  const limit = Number(maxWords) || null
  const words = countWords(text)
  const over = limit !== null && words > limit
  const Input = multiline ? 'textarea' : 'input'
  const counterId = useId()

  return (
    <div className="word-limit">
      <Input
        type={multiline ? undefined : 'text'}
        rows={multiline ? 4 : undefined}
        value={text}
        placeholder={placeholder}
        aria-label={label}
        aria-describedby={limit ? counterId : undefined}
        aria-invalid={over || undefined}
        className={over ? 'over-limit' : undefined}
        onChange={(e) => (onChange ? onChange(e.target.value) : setDraft(e.target.value))}
      />
      {limit && (
        <p id={counterId} className={over ? 'word-count over' : 'word-count'} aria-live="polite">
          {over ? `${words - limit} word${words - limit === 1 ? '' : 's'} over the ${limit}-word limit` : `${words} / ${limit} words`}
        </p>
      )}
    </div>
  )
}

export function ScoreSlider({ min, max, value, onChange, label }) {
  const lo = Number(min)
  const hi = Number(max)
  const current = value ?? Math.round((lo + hi) / 2)
  const percent = hi > lo ? ((current - lo) / (hi - lo)) * 100 : 0
  return (
    <div className="score-slider">
      <input
        type="range"
        min={lo}
        max={hi}
        value={current}
        aria-label={label}
        style={{ '--fill': `${percent}%` }}
        onChange={(e) => onChange?.(Number(e.target.value))}
      />
      <span className="score-bubble">
        {current}
        <small> / {hi}</small>
      </span>
    </div>
  )
}
