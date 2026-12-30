import { intervalToDuration, isDate, isValid, parseISO } from 'date-fns'

import { sharedCopy } from '../copy/index.js'

/**
 * @param {Date | string} dateOfBirth
 * @param {Date} [now]
 * @returns {string} e.g. "3 years, 6 months", "3 years, 0 months" or
 *   "0 years, 6 months", or "Less than 1 month" under a month. Empty when there
 *   is no usable date of birth - missing, unparseable or in the future - so
 *   a page never shows a made-up age.
 */
export function formatAge(dateOfBirth, now = new Date()) {
  if (!dateOfBirth) {
    return ''
  }

  const start = isDate(dateOfBirth) ? dateOfBirth : parseISO(dateOfBirth)

  if (!isValid(start) || start > now) {
    return ''
  }

  // intervalToDuration omits a unit entirely (rather than returning 0) when
  // its value is zero, so years/months need a default.
  const { years = 0, months = 0 } = intervalToDuration({ start, end: now })

  if (years === 0 && months === 0) {
    return sharedCopy('LRS-0068') // LRS-0068 Less than 1 month
  }

  // LRS-0067 {years} years
  return sharedCopy('LRS-0067', { years, months })
}
