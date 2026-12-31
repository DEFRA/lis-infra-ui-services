import nunjucks from 'nunjucks'
import { describe, expect, test, vi } from 'vitest'

import { createCopy, errorMessages, errorText } from './create-copy.js'

vi.mock('./en.js', () => ({
  en: { 'shared.title.serviceName': 'Livestock Information' }
}))

describe('createCopy()', () => {
  test('gives the text for a key', () => {
    // Arrange
    const copy = createCopy({ 'cattle.death.body.example': 'Holding details' })

    // Act
    const result = copy('cattle.death.body.example')

    // Assert
    expect(result).toBe('Holding details')
  })

  test("reads ui-services' own entries too", () => {
    // Arrange
    const copy = createCopy({ 'cattle.death.body.example': 'Holding details' })

    // Act
    const result = copy('shared.title.serviceName')

    // Assert
    expect(result).toBe('Livestock Information')
  })

  test('fills placeholders', () => {
    // Arrange
    const copy = createCopy({ 'cattle.death.body.example': 'Cattle on {cph}' })

    // Act
    const result = copy('cattle.death.body.example', { cph: '22/001/0001' })

    // Assert
    expect(result).toBe('Cattle on 22/001/0001')
  })

  test.each([
    [0, '0 deaths reported'],
    [1, '1 death reported'],
    [2, '2 deaths reported'],
    [1234, '1234 deaths reported']
  ])('words a plural for a count of %i', (count, expected) => {
    // Arrange
    const copy = createCopy({
      'cattle.death.body.example':
        '{count, plural, one {{count} death reported} other {{count} deaths reported}}'
    })

    // Act
    const result = copy('cattle.death.body.example', { count })

    // Assert
    expect(result).toBe(expected)
  })

  test('prints straight and curly apostrophes as written', () => {
    // Arrange
    const copy = createCopy({
      'cattle.death.body.example':
        "You can’t change the keeper's details for '{cph}'"
    })

    // Act
    const result = copy('cattle.death.body.example', { cph: '22/001/0001' })

    // Assert
    expect(result).toBe(
      "You can’t change the keeper's details for '22/001/0001'"
    )
  })

  test('accepts an empty string as a value', () => {
    // Arrange
    const copy = createCopy({ 'cattle.death.body.example': 'Cattle on {cph}.' })

    // Act
    const result = copy('cattle.death.body.example', { cph: '' })

    // Assert
    expect(result).toBe('Cattle on .')
  })

  test('accepts 0 as a value', () => {
    // Arrange
    const copy = createCopy({ 'cattle.death.body.example': '{total} cattle' })

    // Act
    const result = copy('cattle.death.body.example', { total: 0 })

    // Assert
    expect(result).toBe('0 cattle')
  })

  test('ignores a value the entry has no placeholder for', () => {
    // Arrange
    const copy = createCopy({ 'cattle.death.body.example': 'Holding details' })

    // Act
    const result = copy('cattle.death.body.example', { cph: undefined })

    // Assert
    expect(result).toBe('Holding details')
  })

  test('a plain entry is not marked safe', () => {
    // Arrange
    const copy = createCopy({
      'cattle.death.body.example':
        '<strong>No holdings</strong> match ‘{search}’'
    })

    // Act
    const result = copy('cattle.death.body.example', {
      search: '<b>Oakfield</b>'
    })

    // Assert
    expect(result).toBe('<strong>No holdings</strong> match ‘<b>Oakfield</b>’')
  })

  test('an { html } entry is returned safe with values escaped', () => {
    // Arrange
    const copy = createCopy({
      'cattle.death.body.example': {
        html: '<strong>No holdings</strong> match ‘{search}’'
      }
    })

    // Act
    const result = copy('cattle.death.body.example', {
      search: '<script>alert(1)</script>'
    })

    // Assert
    expect(result).toBeInstanceOf(nunjucks.runtime.SafeString)
    expect(result.toString()).toBe(
      '<strong>No holdings</strong> match ‘&lt;script&gt;alert(1)&lt;/script&gt;’'
    )
  })

  test('escapes quotes and ampersands in an HTML entry, and passes numbers', () => {
    // Arrange
    const copy = createCopy({
      'cattle.death.body.example': {
        html: '<a href="{href}">{total} holdings</a>'
      }
    })

    // Act
    const result = copy('cattle.death.body.example', {
      href: `/a?b=1&c="'`,
      total: 1234
    })

    // Assert
    expect(result.toString()).toBe(
      '<a href="/a?b=1&amp;c=&quot;&#39;">1234 holdings</a>'
    )
  })

  test('escapes a value that is neither a string nor a number in an HTML entry', () => {
    // Arrange
    const copy = createCopy({
      'cattle.death.body.example': { html: '<b>{search}</b>' }
    })

    // Act
    const result = copy('cattle.death.body.example', { search: ['<script>'] })

    // Assert
    expect(result.toString()).toBe('<b>&lt;script&gt;</b>')
  })

  test('throws No copy for <key>', () => {
    // Arrange
    const copy = createCopy({ 'cattle.death.body.example': 'Cattle on {cph}' })

    // Act
    let error
    try {
      copy('cattle.death.body.missing')
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe('No copy for cattle.death.body.missing')
  })

  test('throws for the name of something every object has', () => {
    // Arrange
    const copy = createCopy({ 'cattle.death.body.example': 'Cattle on {cph}' })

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

  test('throws naming the key and the placeholder given no value', () => {
    // Arrange
    const copy = createCopy({ 'cattle.death.body.example': 'Cattle on {cph}' })

    // Act
    let error
    try {
      copy('cattle.death.body.example')
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy cattle.death.body.example needs a value for "cph"'
    )
  })

  test('throws when a value is undefined', () => {
    // Arrange
    const copy = createCopy({ 'cattle.death.body.example': 'Cattle on {cph}' })

    // Act
    let error
    try {
      copy('cattle.death.body.example', { cph: undefined })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy cattle.death.body.example needs a value for "cph"'
    )
  })

  test('throws when a value is null', () => {
    // Arrange
    const copy = createCopy({ 'cattle.death.body.example': 'Cattle on {cph}' })

    // Act
    let error
    try {
      copy('cattle.death.body.example', { cph: null })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy cattle.death.body.example needs a value for "cph"'
    )
  })

  test('throws when a plural has no count', () => {
    // Arrange
    const copy = createCopy({
      'cattle.death.body.example':
        '{count, plural, one {One death} other {Deaths}}'
    })

    // Act
    let error
    try {
      copy('cattle.death.body.example', {})
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy cattle.death.body.example needs a value for "count"'
    )
  })

  test("throws for an app key that is also in ui-services' file", () => {
    // Act
    let error
    try {
      createCopy({ 'shared.title.serviceName': 'Reused' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      "Copy key shared.title.serviceName is in both ui-services' language file and the app's"
    )
  })

  // Joined up, so a search for a leftover code finds nothing in this repo.
  test.each([
    ['LRS', '0001'].join('-'),
    'Cattle.death.title.x',
    'cattle.title',
    'cattle.death.hint-text.x.y',
    'cattle.death.error.dateOfDeath.required.today'
  ])('throws for an app key that is not dotted camelCase: %s', (key) => {
    // Act
    let error
    try {
      createCopy({ [key]: 'Holding details' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      `Copy key "${key}" must be dotted camelCase words, for example cattle.death.error.dateOfDeath.required`
    )
  })

  test('refuses a function as an entry', () => {
    // Act
    let error
    try {
      createCopy({ 'cattle.death.body.example': () => 'Holding details' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy cattle.death.body.example must be a string or { html: string }'
    )
  })

  test('refuses null as an entry', () => {
    // Act
    let error
    try {
      createCopy({ 'cattle.death.body.example': null })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy cattle.death.body.example must be a string or { html: string }'
    )
  })

  test('refuses an object with no html as an entry', () => {
    // Act
    let error
    try {
      createCopy({ 'cattle.death.body.example': { text: 'Holding details' } })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy cattle.death.body.example must be a string or { html: string }'
    )
  })

  test('refuses an object whose html is not a string as an entry', () => {
    // Act
    let error
    try {
      createCopy({ 'cattle.death.body.example': { html: () => '' } })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy cattle.death.body.example must be a string or { html: string }'
    )
  })

  test('refuses an entry that is not valid ICU MessageFormat', () => {
    // Act
    let error
    try {
      createCopy({ 'cattle.death.body.example': 'Cattle on {cph' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy cattle.death.body.example is not valid ICU MessageFormat: EXPECT_ARGUMENT_CLOSING_BRACE'
    )
  })

  test('refuses # inside a plural', () => {
    // Act
    let error
    try {
      createCopy({
        'cattle.death.body.example':
          '{count, plural, one {# death} other {# deaths}}'
      })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy cattle.death.body.example may use only {name} and plural: write {count}, not #, and format numbers and dates before passing them'
    )
  })

  test('refuses a select', () => {
    // Act
    let error
    try {
      createCopy({
        'cattle.death.body.example': '{sex, select, male {Bull} other {Cow}}'
      })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy cattle.death.body.example may use only {name} and plural: write {count}, not #, and format numbers and dates before passing them'
    )
  })

  test('refuses a selectordinal', () => {
    // Act
    let error
    try {
      createCopy({
        'cattle.death.body.example':
          '{place, selectordinal, one {{place}st} other {{place}th}}'
      })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy cattle.death.body.example may use only {name} and plural: write {count}, not #, and format numbers and dates before passing them'
    )
  })

  test('refuses a number argument', () => {
    // Act
    let error
    try {
      createCopy({ 'cattle.death.body.example': '{total, number}' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy cattle.death.body.example may use only {name} and plural: write {count}, not #, and format numbers and dates before passing them'
    )
  })

  test('refuses a date argument', () => {
    // Act
    let error
    try {
      createCopy({ 'cattle.death.body.example': '{day, date}' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy cattle.death.body.example may use only {name} and plural: write {count}, not #, and format numbers and dates before passing them'
    )
  })

  test('refuses a time argument', () => {
    // Act
    let error
    try {
      createCopy({ 'cattle.death.body.example': '{day, time}' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy cattle.death.body.example may use only {name} and plural: write {count}, not #, and format numbers and dates before passing them'
    )
  })

  test('refuses a number argument inside a plural', () => {
    // Act
    let error
    try {
      createCopy({
        'cattle.death.body.example':
          '{count, plural, one {One} other {{count, number}}}'
      })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe(
      'Copy cattle.death.body.example may use only {name} and plural: write {count}, not #, and format numbers and dates before passing them'
    )
  })
})

describe('errorText()', () => {
  test('builds the key from the prefix, field and validation code', () => {
    // Arrange
    const copy = createCopy({
      'cattle.death.error.dateOfDeath.required': 'Enter the date of death'
    })
    const error = { field: 'dateOfDeath', code: 'required' }

    // Act
    const result = errorText(copy, 'cattle.death.error', error)

    // Assert
    expect(result).toBe('Enter the date of death')
  })

  test('uses the field segment given for the form field', () => {
    // Arrange
    const copy = createCopy({
      'cattle.death.error.unregisteredEarTag.required':
        'Enter the ear tag number'
    })
    const error = { field: 'earTag', code: 'required' }
    const fields = { earTag: 'unregisteredEarTag' }

    // Act
    const result = errorText(copy, 'cattle.death.error', error, { fields })

    // Assert
    expect(result).toBe('Enter the ear tag number')
  })

  test('passes values given as an object', () => {
    // Arrange
    const copy = createCopy({
      'cattle.death.error.tags.tooMany': 'Enter {max} or fewer'
    })
    const error = { field: 'tags', code: 'tooMany' }
    const values = { max: 50 }

    // Act
    const result = errorText(copy, 'cattle.death.error', error, { values })

    // Assert
    expect(result).toBe('Enter 50 or fewer')
  })

  test('passes values given as a function of the error', () => {
    // Arrange
    const copy = createCopy({
      'cattle.death.error.earTag.notOnHolding':
        '{earTag} is not on this holding'
    })
    const error = { field: 'earTag', code: 'notOnHolding', earTag: 'UK 1' }
    const values = ({ earTag }) => ({ earTag })

    // Act
    const result = errorText(copy, 'cattle.death.error', error, { values })

    // Assert
    expect(result).toBe('UK 1 is not on this holding')
  })

  test('throws for an unknown validation code', () => {
    // Arrange
    const copy = createCopy({
      'cattle.death.error.sex.required': 'Select the sex'
    })

    // Act
    let error
    try {
      errorText(copy, 'cattle.death.error', { field: 'sex', code: 'unknown' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error?.message).toBe('No copy for cattle.death.error.sex.unknown')
  })

  test('does not take a field named constructor from the prototype', () => {
    // Arrange
    const copy = createCopy({
      'cattle.death.error.constructor.required': 'Enter the constructor'
    })
    const error = { field: 'constructor', code: 'required' }

    // Act
    const result = errorText(copy, 'cattle.death.error', error, { fields: {} })

    // Assert
    expect(result).toBe('Enter the constructor')
  })
})

describe('errorMessages()', () => {
  test('lists errors in order, linked and keyed by form field, not alias', () => {
    // Arrange
    const copy = createCopy({
      'cattle.death.error.dateOfDeath.required': 'Enter the date of death',
      'cattle.death.error.dateOfDeath.future':
        'Date of death must be in the past',
      'cattle.death.error.unregisteredEarTag.required':
        'Enter the ear tag number'
    })
    const errors = [
      { field: 'earTag', code: 'required' },
      { field: 'dateOfDeath', code: 'required' }
    ]
    const fields = { earTag: 'unregisteredEarTag' }

    // Act
    const result = errorMessages(copy, 'cattle.death.error', errors, { fields })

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
    const copy = createCopy({
      'cattle.death.error.dateOfDeath.required': 'Enter the date of death',
      'cattle.death.error.dateOfDeath.future':
        'Date of death must be in the past',
      'cattle.death.error.unregisteredEarTag.required':
        'Enter the ear tag number'
    })
    const errors = [
      { field: 'dateOfDeath', code: 'required' },
      { field: 'dateOfDeath', code: 'future' }
    ]

    // Act
    const result = errorMessages(copy, 'cattle.death.error', errors)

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

  test('passes values on', () => {
    // Arrange
    const copy = createCopy({
      'cattle.death.error.tags.tooMany': 'Enter {max} or fewer'
    })
    const errors = [{ field: 'tags', code: 'tooMany' }]

    // Act
    const result = errorMessages(copy, 'cattle.death.error', errors, {
      values: { max: 50 }
    })

    // Assert
    expect(result).toEqual({
      errorList: [{ text: 'Enter 50 or fewer', href: '#tags' }],
      fieldErrors: { tags: { text: 'Enter 50 or fewer' } }
    })
  })

  test('returns an empty list and object for no errors', () => {
    // Arrange
    const copy = createCopy({
      'cattle.death.error.dateOfDeath.required': 'Enter the date of death',
      'cattle.death.error.dateOfDeath.future':
        'Date of death must be in the past',
      'cattle.death.error.unregisteredEarTag.required':
        'Enter the ear tag number'
    })

    // Act
    const result = errorMessages(copy, 'cattle.death.error', [])

    // Assert
    expect(result).toEqual({ errorList: [], fieldErrors: {} })
  })

  test('returns an empty list and object when errors are left out', () => {
    // Arrange
    const copy = createCopy({
      'cattle.death.error.dateOfDeath.required': 'Enter the date of death',
      'cattle.death.error.dateOfDeath.future':
        'Date of death must be in the past',
      'cattle.death.error.unregisteredEarTag.required':
        'Enter the ear tag number'
    })

    // Act
    const result = errorMessages(copy, 'cattle.death.error')

    // Assert
    expect(result).toEqual({ errorList: [], fieldErrors: {} })
  })
})
