import { IntlMessageFormat } from 'intl-messageformat'
import escapeHtml from 'lodash/escape.js'
import nunjucks from 'nunjucks'

import { en } from './en.js'

const LOCALE = 'en-GB'
const CODE_PATTERN = /^LRS-\d{4}$/

// The parser's element types, which intl-messageformat does not export.
const LITERAL = 0
const ARGUMENT = 1
const PLURAL = 6

/**
 * @typedef {string | { html: string }} CopyEntry - plain text, or text that may
 * hold markup
 */

/**
 * @callback CopyLookup
 * @param {string} code
 * @param {object} [values] - a value for each placeholder in the entry
 * @returns {string} the text; for an HTML entry it is a Nunjucks SafeString,
 *   which is a String, so callers treat both alike
 */

function getSource(code, entry) {
  const source = typeof entry === 'string' ? entry : entry?.html
  if (typeof source !== 'string') {
    throw new TypeError(`Copy ${code} must be a string or { html: string }`)
  }
  return source
}

function parse(code, source) {
  try {
    // ICU quotes with the straight apostrophe; doubled, it prints as typed.
    return new IntlMessageFormat(
      source.replaceAll("'", "''"),
      LOCALE,
      undefined,
      { ignoreTag: true }
    )
  } catch (error) {
    throw new Error(
      `Copy ${code} is not valid ICU MessageFormat: ${error.message}`,
      { cause: error }
    )
  }
}

function isCardinalPlural({ type, pluralType }) {
  return type === PLURAL && pluralType === 'cardinal'
}

function getPlaceholders(code, elements) {
  return elements.flatMap((element) => {
    if (element.type === LITERAL) {
      return []
    }
    if (element.type === ARGUMENT) {
      return [element.value]
    }
    if (isCardinalPlural(element)) {
      const branches = Object.values(element.options)
      return [
        element.value,
        ...branches.flatMap(({ value }) => getPlaceholders(code, value))
      ]
    }
    throw new Error(
      `Copy ${code} may use only {name} and plural: write {count}, not #, and format numbers and dates before passing them`
    )
  })
}

function compileEntry(code, entry) {
  const message = parse(code, getSource(code, entry))

  return {
    message,
    placeholders: new Set(getPlaceholders(code, message.getAst())),
    isHtml: typeof entry !== 'string'
  }
}

function assertAppCode(code) {
  if (!CODE_PATTERN.test(code)) {
    throw new Error(`Copy code "${code}" must be LRS- and four digits`)
  }
  if (Object.hasOwn(en, code)) {
    throw new Error(
      `Copy code ${code} is in both ui-services' language file and the app's`
    )
  }
}

function prepareValue(value, isHtml) {
  if (typeof value === 'number') {
    return value
  }
  return isHtml ? escapeHtml(String(value)) : String(value)
}

/**
 * Builds the lookup over an app's language file and this package's own. Every
 * entry is checked here, so a mistake in a language file stops the app starting.
 * @param {{ [code: string]: CopyEntry }} [appEntries]
 * @returns {CopyLookup}
 */
export function createCopy(appEntries = {}) {
  Object.keys(appEntries).forEach(assertAppCode)

  const compiled = new Map(
    Object.entries({ ...en, ...appEntries }).map(([code, entry]) => [
      code,
      compileEntry(code, entry)
    ])
  )

  return function copy(code, values = {}) {
    const entry = compiled.get(code)
    if (!entry) {
      throw new Error(`No copy for ${code}`)
    }

    const prepared = {}
    for (const name of entry.placeholders) {
      const value = values?.[name]
      if (value === undefined || value === null) {
        throw new Error(`Copy ${code} needs a value for "${name}"`)
      }
      prepared[name] = prepareValue(value, entry.isHtml)
    }

    const text = entry.message.format(prepared)
    return entry.isHtml ? new nunjucks.runtime.SafeString(text) : text
  }
}

/**
 * The message code for a validation error, from a route's own map. Throws
 * rather than show an error with no words.
 * @param {{ [field: string]: { [code: string]: string } }} map
 * @param {string} field
 * @param {string} code - the validation code
 * @returns {string}
 */
export function messageCode(map, field, code) {
  const fieldCodes = map && Object.hasOwn(map, field) ? map[field] : undefined
  if (!fieldCodes || !Object.hasOwn(fieldCodes, code)) {
    throw new Error(`No message for ${field} ${code}`)
  }
  return fieldCodes[code]
}

/**
 * The error summary list and the field errors for a page's validation errors,
 * worded from a route's own map.
 * @param {CopyLookup} copy
 * @param {{ [field: string]: { [code: string]: string } }} map
 * @param {{ field: string, code: string }[]} [errors]
 * @returns {{ errorList: { text: string, href: string }[], fieldErrors: { [field: string]: { text: string } } }}
 */
export function errorMessages(copy, map, errors = []) {
  const messages = errors.map(({ field, code }) => ({
    field,
    text: copy(messageCode(map, field, code))
  }))
  const errorList = messages.map(({ field, text }) => ({
    text,
    href: `#${field}`
  }))
  const fieldErrors = Object.fromEntries(
    messages.map(({ field, text }) => [field, { text }])
  )

  return { errorList, fieldErrors }
}
