// Temporary in-memory data so the UI can be built before the backend exists.
// Replace these functions with real fetch() calls to the Javalin API later;
// they already return Promises so callers won't need to change.
// Data resets when the page reloads.

import { newId } from '../model.js'

const text = (id, label, extra = {}) => ({ id, type: 'short_text', label, helpText: '', required: true, maxWords: '', carryFrom: null, ...extra })
const long = (id, label, maxWords, extra = {}) => ({ id, type: 'long_text', label, helpText: '', required: true, maxWords, carryFrom: null, ...extra })
const score = (id, label, max) => ({ id, type: 'score', label, helpText: '', required: true, scale: { min: 0, max }, visibility: 'private' })
const feedback = (id) => ({ id, type: 'feedback', label: 'Feedback for the applicant', helpText: '', required: true, maxWords: '', visibility: 'shared' })

function elevatorPitch(year) {
  const y = year
  return {
    id: `elevator-pitch-${y}`,
    status: 'ready',
    name: `Elevator Pitch Competition ${y}`,
    description: 'Pitch your venture idea in under two minutes.',
    logo: null,
    rubric: { name: 'elevator-pitch-rubric.pdf', url: null },
    startDate: `${y}-01-11`,
    endDate: `${y}-03-20`,
    rounds: [
      {
        id: `ep${y}-r1`,
        name: 'Written application',
        opensAt: `${y}-01-11`,
        dueAt: `${y}-01-25`,
        eligibility: 'everyone',
        applicant: {
          mode: 'form',
          fields: [text('product-name', 'Product name'), long('description', 'Describe your product', 250)],
          info: { message: '', eventDate: '', location: '' },
        },
        judging: {
          enabled: true,
          dueAt: `${y}-02-01`,
          fields: [score('idea', 'Strength of idea', 10), feedback('fb1')],
          advanceCount: '',
        },
        rubric: null,
      },
      {
        id: `ep${y}-r2`,
        name: 'Pitch video',
        opensAt: `${y}-02-02`,
        dueAt: `${y}-02-16`,
        eligibility: 'everyone',
        applicant: {
          mode: 'form',
          fields: [
            text('product-name-2', 'Product name', { carryFrom: { roundId: `ep${y}-r1`, fieldId: 'product-name' } }),
            long('description-2', 'Describe your product', 250, { carryFrom: { roundId: `ep${y}-r1`, fieldId: 'description' } }),
            { id: 'video', type: 'link', label: 'Link to your pitch video', helpText: 'Upload it to YouTube or Google Drive and paste the link. Two minutes or less.', required: true, carryFrom: null },
          ],
          info: { message: '', eventDate: '', location: '' },
        },
        judging: {
          enabled: true,
          dueAt: `${y}-02-23`,
          fields: [score('delivery', 'Delivery', 10), score('idea-2', 'Strength of idea', 10), feedback('fb2')],
          advanceCount: '8',
        },
        rubric: null,
      },
      {
        id: `ep${y}-r3`,
        name: 'Live presentation',
        opensAt: `${y}-03-20`,
        dueAt: `${y}-03-20`,
        eligibility: 'advanced',
        applicant: {
          mode: 'info',
          fields: [],
          info: { message: 'Congratulations, you’re a finalist! Present your pitch live to the judges.', eventDate: `${y}-03-20`, location: 'Hoyt Lecture Room' },
        },
        judging: {
          enabled: true,
          dueAt: `${y}-03-20`,
          fields: [score('live', 'Overall presentation', 100), feedback('fb3')],
          advanceCount: '3',
        },
        rubric: { name: 'live-round-rubric.pdf', url: null },
      },
    ],
  }
}

let competitions = [
  elevatorPitch(2027),
  {
    id: 'wolverine-venture-battle-2027',
    status: 'draft',
    name: 'Wolverine Venture Battle 2027',
    description: '',
    logo: null,
    rubric: null,
    startDate: '2027-02-01',
    endDate: '2027-04-17',
    rounds: [],
  },
  elevatorPitch(2026),
]

export async function listCompetitions() {
  return structuredClone(competitions)
}

export async function getCompetition(id) {
  const found = competitions.find((c) => c.id === id)
  return found ? structuredClone(found) : null
}

// Create or update (used for both drafts and finished competitions).
export async function saveCompetition(competition) {
  const copy = structuredClone(competition)
  const index = competitions.findIndex((c) => c.id === copy.id)
  if (index === -1) competitions = [copy, ...competitions]
  else competitions[index] = copy
  return structuredClone(copy)
}

// Starting point for "copy a past competition": same structure and forms,
// new ids, and dates cleared so the organizer sets this year's timeline.
export function copyForNewCompetition(source) {
  const roundIds = new Map()
  const fieldIds = new Map()
  const freshFields = (fields) =>
    fields.map((f) => {
      const id = newId('field')
      fieldIds.set(f.id, id)
      return { ...structuredClone(f), id }
    })

  const rounds = source.rounds.map((r) => {
    const id = newId('round')
    roundIds.set(r.id, id)
    return {
      ...structuredClone(r),
      id,
      opensAt: '',
      dueAt: '',
      applicant: { ...structuredClone(r.applicant), fields: freshFields(r.applicant.fields), info: { ...r.applicant.info, eventDate: '' } },
      judging: { ...structuredClone(r.judging), dueAt: '', fields: freshFields(r.judging.fields) },
    }
  })

  // Re-point carry-forward links at the new ids.
  for (const r of rounds) {
    for (const f of r.applicant.fields) {
      if (f.carryFrom) f.carryFrom = { roundId: roundIds.get(f.carryFrom.roundId), fieldId: fieldIds.get(f.carryFrom.fieldId) }
    }
  }

  return {
    ...structuredClone(source),
    id: newId('comp'),
    status: 'draft',
    name: source.name.replace(/\b(19|20)\d{2}\b/, (y) => String(Number(y) + 1)),
    startDate: '',
    endDate: '',
    rounds,
  }
}
