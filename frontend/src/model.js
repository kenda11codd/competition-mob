// Shapes and rules for competitions, rounds, and form fields.
// Fields are generic (label + type + options) so new input types only need an
// entry in the type lists below.

export const APPLICANT_FIELD_TYPES = [
  { type: 'short_text', label: 'Short text', hint: 'A name, title, or one-line answer' },
  { type: 'long_text', label: 'Long text', hint: 'A description or written answer' },
  { type: 'number', label: 'Number', hint: 'A count, amount, or year' },
  { type: 'date', label: 'Date', hint: 'A calendar date' },
  { type: 'choice', label: 'Choice', hint: 'Pick one from a list you write' },
  { type: 'file', label: 'File upload', hint: 'Slides, a business plan, or a PDF' },
  { type: 'link', label: 'Link', hint: 'A website, or a video on YouTube or Drive' },
  { type: 'email', label: 'Email', hint: 'An email address' },
  { type: 'team', label: 'Team members', hint: 'Name, email, ID, major, and year for each member' },
]

// Columns every applicant fills in for each team member (one row per member).
export const TEAM_MEMBER_FIELDS = [
  { key: 'firstName', label: 'First name', inputType: 'text' },
  { key: 'lastName', label: 'Last name', inputType: 'text' },
  { key: 'email', label: 'Email', inputType: 'email', placeholder: 'name@school.edu' },
  { key: 'studentId', label: 'Student ID', inputType: 'text' },
  { key: 'major', label: 'Major', inputType: 'text' },
  { key: 'classYear', label: 'Class year', inputType: 'number', placeholder: 'e.g. 2027' },
]

export function newTeamMember() {
  return { id: newId('member'), ...Object.fromEntries(TEAM_MEMBER_FIELDS.map((f) => [f.key, ''])) }
}

export const JUDGE_FIELD_TYPES = [
  { type: 'score', label: 'Score', hint: 'A slider from low to high' },
  { type: 'feedback', label: 'Feedback', hint: 'Typed or recorded by voice' },
  { type: 'short_text', label: 'Short text', hint: 'A brief note' },
  { type: 'long_text', label: 'Long text', hint: 'A longer written answer' },
  { type: 'choice', label: 'Choice', hint: 'Pick one from a list you write' },
  { type: 'yes_no', label: 'Yes / No', hint: 'A simple yes or no' },
]

// Voice feedback uploads/recordings (tentative, see CLAUDE.md).
export const VOICE_FORMATS = ['MP3', 'MP4', 'M4A']

export const TEXT_TYPES = ['short_text', 'long_text', 'feedback']

export function fieldTypeLabel(type) {
  const all = [...APPLICANT_FIELD_TYPES, ...JUDGE_FIELD_TYPES]
  return all.find((t) => t.type === type)?.label ?? type
}

export function newId(prefix = 'id') {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`
}

export function newCompetition() {
  return {
    id: newId('comp'),
    status: 'draft',
    name: '',
    description: '',
    logo: null, // { name, url }
    rubric: null, // { name, url } PDF
    startDate: '',
    endDate: '',
    rounds: [],
  }
}

export function newRound(index) {
  return {
    id: newId('round'),
    name: `Round ${index + 1}`,
    opensAt: '',
    dueAt: '',
    eligibility: index === 0 ? 'everyone' : 'advanced', // 'everyone' | 'advanced'
    applicant: {
      mode: 'form', // 'form' | 'info'
      fields: [],
      info: { message: '', eventDate: '', location: '' },
    },
    judging: {
      enabled: true,
      dueAt: '',
      fields: [],
      advanceCount: '',
    },
    rubric: null, // null = use the competition rubric; otherwise { name, url }
  }
}

export function newField(type, audience) {
  const field = {
    id: newId('field'),
    type,
    label: '',
    helpText: '',
    required: true,
  }
  if (TEXT_TYPES.includes(type)) field.maxWords = ''
  if (type === 'choice') {
    field.options = ['', '']
    field.allowOther = false // adds an "Other" choice with a text box
  }
  if (type === 'score') {
    field.scale = { min: 0, max: 10 }
    field.weight = '' // percent of the total score; blank on every score question = equal weights
  }
  if (type === 'team') field.maxMembers = '' // blank = no limit
  if (audience === 'applicant') field.carryFrom = null // { roundId, fieldId }
  if (audience === 'judge') field.visibility = type === 'score' ? 'private' : 'shared' // 'shared' | 'private'
  return field
}

// ---------- Score weights ----------
// Each score question can be worth a percentage of a judge's total score.
// If no weights are entered, every score question counts equally.

const hasWeight = (f) => f.weight !== undefined && f.weight !== ''

export function scoreWeights(fields) {
  const scored = fields.filter((f) => f.type === 'score')
  const custom = scored.some(hasWeight)
  const total = scored.reduce((sum, f) => sum + (Number(f.weight) || 0), 0)
  const shares = Object.fromEntries(
    scored.map((f) => [f.id, custom ? Number(f.weight) || 0 : scored.length ? 100 / scored.length : 0]),
  )
  return { scored, custom, total, shares }
}

export function formatPercent(n) {
  return `${Math.round(n * 10) / 10}%`
}

export function validateWeights(fields) {
  const { scored, custom, total } = scoreWeights(fields)
  if (!custom) return []
  const problems = []
  scored.forEach((f, i) => {
    const name = f.label.trim() ? `“${f.label.trim()}”` : `Score question ${i + 1}`
    if (!hasWeight(f)) problems.push(`${name} needs a weight, or clear all weights to count questions equally.`)
    else if (!(Number(f.weight) > 0)) problems.push(`${name} needs a weight above 0%.`)
  })
  if (Math.abs(total - 100) > 0.01) problems.push(`Score weights add up to ${formatPercent(total)}. They need to add up to 100%.`)
  return problems
}

// ---------- Validation: each returns a list of plain-language problems ----------

export function validateBasics(c) {
  const problems = []
  if (!c.name.trim()) problems.push('Give your competition a name.')
  return problems
}

export function validateDates(c) {
  const problems = []
  if (!c.startDate) problems.push('Choose a start date.')
  if (!c.endDate) problems.push('Choose an end date.')
  if (c.startDate && c.endDate && c.endDate < c.startDate) problems.push('The end date must be after the start date.')
  return problems
}

export function validateFields(fields) {
  const problems = []
  fields.forEach((f, i) => {
    const name = f.label.trim() ? `“${f.label.trim()}”` : `Field ${i + 1}`
    if (!f.label.trim()) problems.push(`Field ${i + 1} needs a question or label.`)
    if (f.type === 'choice' && f.options.filter((o) => o.trim()).length < 2)
      problems.push(`${name} needs at least two choices.`)
    if (f.type === 'score' && !(Number(f.scale.max) > Number(f.scale.min)))
      problems.push(`${name} needs a top score higher than its lowest score.`)
    if (f.type === 'team' && f.maxMembers !== '' && !(Number.isInteger(Number(f.maxMembers)) && Number(f.maxMembers) >= 1))
      problems.push(`${name} needs a team size limit of at least 1, or leave it blank for no limit.`)
  })
  return problems
}

export function validateRoundBasics(r) {
  const problems = []
  if (!r.name.trim()) problems.push('Give this round a name.')
  if (!r.opensAt) problems.push('Choose when this round opens.')
  if (!r.dueAt) problems.push(r.applicant.mode === 'info' ? 'Choose when this round ends.' : 'Choose when applications are due.')
  if (r.opensAt && r.dueAt && r.dueAt < r.opensAt) problems.push('The due date must be on or after the opening date.')
  return problems
}

export function validateApplicant(r) {
  if (r.applicant.mode === 'info') {
    return r.applicant.info.message.trim() ? [] : ['Write the information applicants will see.']
  }
  const problems = validateFields(r.applicant.fields)
  if (r.applicant.fields.length === 0) problems.unshift('Add at least one field, or switch to an information screen.')
  return problems
}

export function validateJudging(r) {
  if (!r.judging.enabled) return []
  const problems = []
  if (!r.judging.dueAt) problems.push('Choose when judging is due.')
  if (r.judging.dueAt && r.dueAt && r.judging.dueAt < r.dueAt) problems.push('Judging must be due on or after the application due date.')
  if (r.judging.fields.length === 0) problems.push('Add at least one field for judges.')
  problems.push(...validateFields(r.judging.fields))
  problems.push(...validateWeights(r.judging.fields))
  if (r.judging.advanceCount !== '' && !(Number(r.judging.advanceCount) > 0))
    problems.push('The number advancing must be a positive number, or left blank.')
  return problems
}

export function validateRubric(r) {
  return r.rubric?.pending ? ['Upload this round’s rubric, or use the competition rubric.'] : []
}

export function validateRound(r) {
  return [...validateRoundBasics(r), ...validateApplicant(r), ...validateJudging(r), ...validateRubric(r)]
}

export function validateCompetition(c) {
  const problems = [...validateBasics(c), ...validateDates(c)]
  if (c.rounds.length === 0) problems.push('Add at least one round.')
  c.rounds.forEach((r) => {
    if (validateRound(r).length) problems.push(`${r.name || 'A round'} isn’t finished.`)
  })
  return problems
}

// Last date anything happens in a round (used for timeline status).
export function roundEndDate(r) {
  return r.judging.enabled && r.judging.dueAt ? r.judging.dueAt : r.dueAt
}
