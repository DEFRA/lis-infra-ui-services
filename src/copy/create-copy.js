import { IntlMessageFormat } from 'intl-messageformat'
import escapeHtml from 'lodash/escape.js'
import nunjucks from 'nunjucks'

import { en } from './en.js'

const LOCALE = 'en-GB'
const KEY_PATTERN = /^[a-z][A-Za-z0-9]*(\.[a-z][A-Za-z0-9]*){2,4}$/

/** The kinds of copy a key can name, in `<prefix>.<kind>.<field>[.<scenario>]`. */
export const COPY_KINDS = [
  'title',
  'heading',
  'label',
  'hint',
  'error',
  'body',
  'inset',
  'warning',
  'panel',
  'notification'
]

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
 * @param {string} key
 * @param {object} [values] - a value for each placeholder in the entry
 * @returns {string} the text; for an HTML entry it is a Nunjucks SafeString,
 *   which is a String, so callers treat both alike
 */

function getSource(key, entry) {
  const source = typeof entry === 'string' ? entry : entry?.html
  if (typeof source !== 'string') {
    throw new TypeError(`Copy ${key} must be a string or { html: string }`)
  }
  return source
}

function parse(key, source) {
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
      `Copy ${key} is not valid ICU MessageFormat: ${error.message}`,
      { cause: error }
    )
  }
}

function isCardinalPlural({ type, pluralType }) {
  return type === PLURAL && pluralType === 'cardinal'
}

function getPlaceholders(key, elements) {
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
        ...branches.flatMap(({ value }) => getPlaceholders(key, value))
      ]
    }
    throw new Error(
      `Copy ${key} may use only {name} and plural: write {count}, not #, and format numbers and dates before passing them`
    )
  })
}

function compileEntry(key, entry) {
  const message = parse(key, getSource(key, entry))

  return {
    message,
    placeholders: new Set(getPlaceholders(key, message.getAst())),
    isHtml: typeof entry !== 'string'
  }
}

function assertAppKey(key) {
  if (!KEY_PATTERN.test(key)) {
    throw new Error(
      `Copy key "${key}" must be dotted camelCase words, for example cattle.death.error.dateOfDeath.required`
    )
  }
  if (Object.hasOwn(en, key)) {
    throw new Error(
      `Copy key ${key} is in both ui-services' language file and the app's`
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
 * @param {{ [key: string]: CopyEntry }} [appEntries]
 * @returns {CopyLookup}
 */
export function createCopy(appEntries = {}) {
  Object.keys(appEntries).forEach(assertAppKey)

  const compiled = new Map(
    Object.entries({ ...en, ...appEntries }).map(([key, entry]) => [
      key,
      compileEntry(key, entry)
    ])
  )

  return function copy(key, values = {}) {
    const entry = compiled.get(key)
    if (!entry) {
      throw new Error(`No copy for ${key}`)
    }

    const prepared = {}
    for (const name of entry.placeholders) {
      const value = values?.[name]
      if (value === undefined || value === null) {
        throw new Error(`Copy ${key} needs a value for "${name}"`)
      }
      prepared[name] = prepareValue(value, entry.isHtml)
    }

    const text = entry.message.format(prepared)
    return entry.isHtml ? new nunjucks.runtime.SafeString(text) : text
  }
}

/**
 * @typedef {object} ValidationError
 * @property {string} field - the form field
 * @property {string} code - the validation code
 */

/**
 * @typedef {object} ErrorTextOptions
 * @property {{ [field: string]: string }} [fields] - the key's field segment,
 *   for a form field whose key names it differently
 * @property {object | ((error: ValidationError) => object)} [values] - a value
 *   for each placeholder, or a function that gives them for an error
 */

/**
 * The words for a validation error, from the entry
 * `<prefix>.<field>.<validation code>`.
 * @param {CopyLookup} copy
 * @param {string} prefix - the key up to and including the kind, for example
 *   cattle.death.error
 * @param {ValidationError} error
 * @param {ErrorTextOptions} [options]
 * @returns {string}
 */
export function errorText(
  copy,
  prefix,
  error,
  { fields = {}, values = {} } = {}
) {
  const field = Object.hasOwn(fields, error.field)
    ? fields[error.field]
    : error.field

  return copy(
    `${prefix}.${field}.${error.code}`,
    typeof values === 'function' ? values(error) : values
  )
}

/**
 * The error summary list and the field errors for a page's validation errors.
 * @param {CopyLookup} copy
 * @param {string} prefix - as for errorText
 * @param {ValidationError[]} [errors]
 * @param {ErrorTextOptions} [options]
 * @returns {{ errorList: { text: string, href: string }[], fieldErrors: { [field: string]: { text: string } } }}
 */
export function errorMessages(copy, prefix, errors = [], options = {}) {
  const messages = errors.map((error) => ({
    field: error.field,
    text: errorText(copy, prefix, error, options)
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
