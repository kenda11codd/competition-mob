// Turns a competition's round dates into a plain-language sentence about where
// it stands. Status is derived from the timeline, never stored by hand.

import { roundEndDate } from './model.js'

const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
const dateWithYear = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

// Dates are stored as YYYY-MM-DD; parse them as local dates, not UTC.
function parseDate(value) {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// End of the given day, so a deadline of Jan 25 lasts through Jan 25.
function endOfDay(value) {
  const date = parseDate(value)
  date.setHours(23, 59, 59, 999)
  return date
}

export function formatDate(value) {
  return value ? dateFormat.format(parseDate(value)) : ''
}

export function formatLongDate(value) {
  return value ? dateWithYear.format(parseDate(value)) : ''
}

export function formatDateRange(start, end) {
  if (!start || !end) return 'Dates not set yet'
  return `${dateFormat.format(parseDate(start))} – ${dateWithYear.format(parseDate(end))}`
}

export function isFinished(competition, now = new Date()) {
  return competition.status !== 'draft' && Boolean(competition.endDate) && now > endOfDay(competition.endDate)
}

export function describeStatus(competition, now = new Date()) {
  const { rounds } = competition

  if (competition.status === 'draft') {
    const text =
      rounds.length === 0
        ? 'Setup isn’t finished. Add rounds so applications can open.'
        : 'Setup isn’t finished. Review it and create the competition.'
    return { text, needsSetup: true }
  }

  if (isFinished(competition, now)) {
    return { text: `Finished ${formatDate(competition.endDate)}.` }
  }

  for (const [index, round] of rounds.entries()) {
    const label = `Round ${index + 1} (${round.name})`
    const isInfo = round.applicant.mode === 'info'

    if (now < parseDate(round.opensAt)) {
      return { text: `${label} opens ${formatDate(round.opensAt)}.` }
    }
    if (now <= endOfDay(round.dueAt)) {
      return {
        text: isInfo ? `${label} is happening now. It ends ${formatDate(round.dueAt)}.` : `${label} is open. Applications are due ${formatDate(round.dueAt)}.`,
      }
    }
    if (round.judging.enabled && now <= endOfDay(roundEndDate(round))) {
      return { text: `${label} is being judged. Judging is due ${formatDate(round.judging.dueAt)}.` }
    }
  }

  return { text: `All rounds are complete. The competition ends ${formatDate(competition.endDate)}.` }
}
