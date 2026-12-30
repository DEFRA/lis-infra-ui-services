import nunjucks from 'nunjucks'
import { describe, expect, test } from 'vitest'

import { createCopy, errorMessages, messageCode } from './create-copy.js'

describe('createCopy()', () => {
  test('returns a plain entry as written', () => {
    // Arrange
    const copy = createCopy({ 'LRS-9001': 'Holding details' })

    // Act
    const result = copy('LRS-9001')

    // Assert
    expect(result).toBe('Holding details')
  })

  test("reads ui-services' own entries too", () => {
    // Arrange
    const copy = createCopy({ 'LRS-9001': 'Holding details' })

    // Act
    const result = copy('LRS-0001')

    // Assert
    expect(result).toBe('Livestock Information')
  })

  test('fills a placeholder', () => {
    // Arrange
    const copy = createCopy({ 'LRS-9001': 'Cattle on {cph}' })

    // Act
    const result = copy('LRS-9001', { cph: '22/001/0001' })

    // Assert
    expect(result).toBe('Cattle on 22/001/0001')
  })

  test('words a plural for a count of 0', () => {
    // Arrange
    const copy = createCopy({
      'LRS-9001':
        '{count, plural, one {{count} death reported} other {{count} deaths reported}}'
    })

    // Act
    const result = copy('LRS-9001', { count: 0 })

    // Assert
    expect(result).toBe('0 deaths reported')
  })

  test('words a plural for a count of 1', () => {
    // Arrange
    const copy = createCopy({
      'LRS-9001':
        '{count, plural, one {{count} death reported} other {{count} deaths reported}}'
    })

    // Act
    const result = copy('LRS-9001', { count: 1 })

    // Assert
    expect(result).toBe('1 death reported')
  })

  test('words a plural for a count of 2', () => {
    // Arrange
    const copy = createCopy({
      'LRS-9001':
        '{count, plural, one {{count} death reported} other {{count} deaths reported}}'
    })

    // Act
    const result = copy('LRS-9001', { count: 2 })

    // Assert
    expect(result).toBe('2 deaths reported')
  })

  test('words a plural for a count of 1234', () => {
    // Arrange
    const copy = createCopy({
      'LRS-9001':
        '{count, plural, one {{count} death reported} other {{count} deaths reported}}'
    })

    // Act
    const result = copy('LRS-9001', { count: 1234 })

    // Assert
    expect(result).toBe('1234 deaths reported')
  })

  test('prints both kinds of apostrophe as typed', () => {
    // Arrange
    const copy = createCopy({
      'LRS-9001': "You can’t change the keeper's details for '{cph}'"
    })

    // Act
    const result = copy('LRS-9001', { cph: '22/001/0001' })

    // Assert
    expect(result).toBe(
      "You can’t change the keeper's details for '22/001/0001'"
    )
  })

  test('accepts an empty string as a value', () => {
    // Arrange
    const copy = createCopy({ 'LRS-9001': 'Cattle on {cph}.' })

    // Act
    const result = copy('LRS-9001', { cph: '' })

    // Assert
    expect(result).toBe('Cattle on .')
  })

  test('accepts 0 as a value', () => {
    // Arrange
    const copy = createCopy({ 'LRS-9001': '{total} cattle' })

    // Act
    const result = copy('LRS-9001', { total: 0 })

    // Assert
    expect(result).toBe('0 cattle')
  })

  test('ignores a value the entry has no placeholder for', () => {
    // Arrange
    const copy = createCopy({ 'LRS-9001': 'Holding details' })

    // Act
    const result = copy('LRS-9001', { cph: undefined })

    // Assert
    expect(result).toBe('Holding details')
  })

  test('leaves markup in a plain entry as a string for the template to escape', () => {
    // Arrange
    const copy = createCopy({
      'LRS-9001': '<strong>No holdings</strong> match ‘{search}’'
    })

    // Act
    const result = copy('LRS-9001', { search: '<b>Oakfield</b>' })

    // Assert
    expect(result).toBe('<strong>No holdings</strong> match ‘<b>Oakfield</b>’')
  })

  test('marks an HTML entry as safe and escapes the values put into it', () => {
    // Arrange
    const copy = createCopy({
      'LRS-9001': { html: '<strong>No holdings</strong> match ‘{search}’' }
    })

    // Act
    const result = copy('LRS-9001', { search: '<script>alert(1)</script>' })

    // Assert
    expect(result).toBeInstanceOf(nunjucks.runtime.SafeString)
    expect(result.toString()).toBe(
      '<strong>No holdings</strong> match ‘&lt;script&gt;alert(1)&lt;/script&gt;’'
    )
  })

  test('escapes quotes and ampersands in an HTML entry, and passes numbers', () => {
    // Arrange
    const copy = createCopy({
      'LRS-9001': { html: '<a href="{href}">{total} holdings</a>' }
    })

    // Act
    const result = copy('LRS-9001', { href: `/a?b=1&c="'`, total: 1234 })

    // Assert
    expect(result.toString()).toBe(
      '<a href="/a?b=1&amp;c=&quot;&#39;">1234 holdings</a>'
    )
  })

  test('escapes a value that is neither a string nor a number in an HTML entry', () => {
    // Arrange
    const copy = createCopy({ 'LRS-9001': { html: '<b>{search}</b>' } })

    // Act
    const result = copy('LRS-9001', { search: ['<script>'] })

    // Assert
    expect(result.toString()).toBe('<b>&lt;script&gt;</b>')
  })

  test('throws naming a code that is in no language file', () => {
    // Arrange
    const copy = createCopy({ 'LRS-9001': 'Cattle on {cph}' })

    // Act
    let error
    try {
      copy('LRS-9002')
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe('No copy for LRS-9002')
  })

  test('throws for the name of something every object has', () => {
    // Arrange
    const copy = createCopy({ 'LRS-9001': 'Cattle on {cph}' })

    // Act
    let error
    try {
      copy('constructor')
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe('No copy for constructor')
  })

  test('throws when a placeholder has no value', () => {
    // Arrange
    const copy = createCopy({ 'LRS-9001': 'Cattle on {cph}' })

    // Act
    let error
    try {
      copy('LRS-9001')
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe('Copy LRS-9001 needs a value for "cph"')
  })

  test('throws when a value is undefined', () => {
    // Arrange
    const copy = createCopy({ 'LRS-9001': 'Cattle on {cph}' })

    // Act
    let error
    try {
      copy('LRS-9001', { cph: undefined })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe('Copy LRS-9001 needs a value for "cph"')
  })

  test('throws when a value is null', () => {
    // Arrange
    const copy = createCopy({ 'LRS-9001': 'Cattle on {cph}' })

    // Act
    let error
    try {
      copy('LRS-9001', { cph: null })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe('Copy LRS-9001 needs a value for "cph"')
  })

  test('throws when a plural has no count', () => {
    // Arrange
    const copy = createCopy({
      'LRS-9001': '{count, plural, one {One death} other {Deaths}}'
    })

    // Act
    let error
    try {
      copy('LRS-9001', {})
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe('Copy LRS-9001 needs a value for "count"')
  })

  test("refuses a code ui-services' own file has", () => {
    // Act
    let error
    try {
      createCopy({ 'LRS-0001': 'Reused' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      "Copy code LRS-0001 is in both ui-services' language file and the app's"
    )
  })

  test('refuses a malformed code', () => {
    // Act
    let error
    try {
      createCopy({ 'LRS-901': 'Holding details' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy code "LRS-901" must be LRS- and four digits'
    )
  })

  test('refuses a function as an entry', () => {
    // Act
    let error
    try {
      createCopy({ 'LRS-9001': () => 'Holding details' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy LRS-9001 must be a string or { html: string }'
    )
  })

  test('refuses null as an entry', () => {
    // Act
    let error
    try {
      createCopy({ 'LRS-9001': null })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy LRS-9001 must be a string or { html: string }'
    )
  })

  test('refuses an object with no html as an entry', () => {
    // Act
    let error
    try {
      createCopy({ 'LRS-9001': { text: 'Holding details' } })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy LRS-9001 must be a string or { html: string }'
    )
  })

  test('refuses an object whose html is not a string as an entry', () => {
    // Act
    let error
    try {
      createCopy({ 'LRS-9001': { html: () => '' } })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy LRS-9001 must be a string or { html: string }'
    )
  })

  test('refuses an entry that is not valid ICU MessageFormat', () => {
    // Act
    let error
    try {
      createCopy({ 'LRS-9001': 'Cattle on {cph' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy LRS-9001 is not valid ICU MessageFormat: EXPECT_ARGUMENT_CLOSING_BRACE'
    )
  })

  test('refuses # inside a plural', () => {
    // Act
    let error
    try {
      createCopy({
        'LRS-9001': '{count, plural, one {# death} other {# deaths}}'
      })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy LRS-9001 may use only {name} and plural: write {count}, not #, and format numbers and dates before passing them'
    )
  })

  test('refuses a select', () => {
    // Act
    let error
    try {
      createCopy({ 'LRS-9001': '{sex, select, male {Bull} other {Cow}}' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy LRS-9001 may use only {name} and plural: write {count}, not #, and format numbers and dates before passing them'
    )
  })

  test('refuses a selectordinal', () => {
    // Act
    let error
    try {
      createCopy({
        'LRS-9001': '{place, selectordinal, one {{place}st} other {{place}th}}'
      })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy LRS-9001 may use only {name} and plural: write {count}, not #, and format numbers and dates before passing them'
    )
  })

  test('refuses a number argument', () => {
    // Act
    let error
    try {
      createCopy({ 'LRS-9001': '{total, number}' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy LRS-9001 may use only {name} and plural: write {count}, not #, and format numbers and dates before passing them'
    )
  })

  test('refuses a date argument', () => {
    // Act
    let error
    try {
      createCopy({ 'LRS-9001': '{day, date}' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy LRS-9001 may use only {name} and plural: write {count}, not #, and format numbers and dates before passing them'
    )
  })

  test('refuses a time argument', () => {
    // Act
    let error
    try {
      createCopy({ 'LRS-9001': '{day, time}' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy LRS-9001 may use only {name} and plural: write {count}, not #, and format numbers and dates before passing them'
    )
  })

  test('refuses a number argument inside a plural', () => {
    // Act
    let error
    try {
      createCopy({
        'LRS-9001': '{count, plural, one {One} other {{count, number}}}'
      })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy LRS-9001 may use only {name} and plural: write {count}, not #, and format numbers and dates before passing them'
    )
  })
})

describe('messageCode()', () => {
  test('returns the code for a field and validation code', () => {
    // Arrange
    const map = { dateOfDeath: { required: 'LRS-9001' } }

    // Act
    const result = messageCode(map, 'dateOfDeath', 'required')

    // Assert
    expect(result).toBe('LRS-9001')
  })

  test('throws for an unknown field', () => {
    // Arrange
    const map = { dateOfDeath: { required: 'LRS-9001' } }

    // Act
    let error
    try {
      messageCode(map, 'earTag', 'required')
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe('No message for earTag required')
  })

  test('throws for an unknown validation code', () => {
    // Arrange
    const map = { dateOfDeath: { required: 'LRS-9001' } }

    // Act
    let error
    try {
      messageCode(map, 'dateOfDeath', 'future')
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe('No message for dateOfDeath future')
  })

  test('throws for a name every object has', () => {
    // Arrange
    const map = { dateOfDeath: { required: 'LRS-9001' } }

    // Act
    let error
    try {
      messageCode(map, 'dateOfDeath', 'toString')
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe('No message for dateOfDeath toString')
  })

  test('throws when there is no map', () => {
    // Act
    let error
    try {
      messageCode(undefined, 'dateOfDeath', 'required')
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe('No message for dateOfDeath required')
  })
})

describe('errorMessages()', () => {
  const entries = {
    'LRS-9001': 'Enter the date of death',
    'LRS-9002': 'Date of death must be in the past',
    'LRS-9003': 'Enter the ear tag number'
  }
  const map = {
    dateOfDeath: { required: 'LRS-9001', future: 'LRS-9002' },
    earTag: { required: 'LRS-9003' }
  }

  test('lists one error and keys it by its field', () => {
    // Arrange
    const copy = createCopy(entries)
    const errors = [{ field: 'dateOfDeath', code: 'required' }]

    // Act
    const result = errorMessages(copy, map, errors)

    // Assert
    expect(result).toEqual({
      errorList: [{ text: 'Enter the date of death', href: '#dateOfDeath' }],
      fieldErrors: { dateOfDeath: { text: 'Enter the date of death' } }
    })
  })

  test('keeps the order of errors on different fields', () => {
    // Arrange
    const copy = createCopy(entries)
    const errors = [
      { field: 'earTag', code: 'required' },
      { field: 'dateOfDeath', code: 'required' }
    ]

    // Act
    const result = errorMessages(copy, map, errors)

    // Assert
    expect(result).toEqual({
      errorList: [
        { text: 'Enter the ear tag number', href: '#earTag' },
        { text: 'Enter the date of death', href: '#dateOfDeath' }
      ],
      fieldErrors: {
        earTag: { text: 'Enter the ear tag number' },
        dateOfDeath: { text: 'Enter the date of death' }
      }
    })
  })

  test('lists both errors on a field and keeps the later one for the field', () => {
    // Arrange
    const copy = createCopy(entries)
    const errors = [
      { field: 'dateOfDeath', code: 'required' },
      { field: 'dateOfDeath', code: 'future' }
    ]

    // Act
    const result = errorMessages(copy, map, errors)

    // Assert
    expect(result).toEqual({
      errorList: [
        { text: 'Enter the date of death', href: '#dateOfDeath' },
        { text: 'Date of death must be in the past', href: '#dateOfDeath' }
      ],
      fieldErrors: {
        dateOfDeath: { text: 'Date of death must be in the past' }
      }
    })
  })

  test('returns empty results for no errors', () => {
    // Arrange
    const copy = createCopy(entries)
    const errors = []

    // Act
    const result = errorMessages(copy, map, errors)

    // Assert
    expect(result).toEqual({ errorList: [], fieldErrors: {} })
  })

  test('returns empty results when errors are left out', () => {
    // Arrange
    const copy = createCopy(entries)

    // Act
    const result = errorMessages(copy, map)

    // Assert
    expect(result).toEqual({ errorList: [], fieldErrors: {} })
  })

  test('throws for an unknown field', () => {
    // Arrange
    const copy = createCopy(entries)
    const errors = [{ field: 'breed', code: 'required' }]

    // Act
    let error
    try {
      errorMessages(copy, map, errors)
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe('No message for breed required')
  })

  test('throws for an unknown validation code', () => {
    // Arrange
    const copy = createCopy(entries)
    const errors = [{ field: 'earTag', code: 'future' }]

    // Act
    let error
    try {
      errorMessages(copy, map, errors)
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe('No message for earTag future')
  })
})
