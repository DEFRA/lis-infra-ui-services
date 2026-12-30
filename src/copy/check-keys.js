import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import escapeRegExp from 'lodash/escapeRegExp.js'

import { COPY_KINDS } from './create-copy.js'
import { en } from './en.js'

/** @import { CopyEntry } from './create-copy.js' */

const NUNJUCKS_COMMENT = /\{#[\s\S]*?#\}/g

// Strings, template literals and regular expressions are matched first, so a //
// inside one is not taken for a comment. A slash straight after an operand is a
// division, not a regular expression.
const JS_COMMENT_OR_LITERAL = new RegExp(
  [
    /(?<comment>\/\/[^\n]*|\/\*[\s\S]*?\*\/)/,
    /'(?:\\.|[^'\\\n])*'/,
    /"(?:\\.|[^"\\\n])*"/,
    /`(?:\\[\s\S]|[^`\\])*`/,
    /(?<![\w)\]}] ?)\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\[\n])+\//
  ]
    .map(({ source }) => source)
    .join('|'),
  'g'
)

function stripComments(file, source) {
  return file.endsWith('.njk')
    ? source.replaceAll(NUNJUCKS_COMMENT, '')
    : source.replaceAll(JS_COMMENT_OR_LITERAL, (match, comment) =>
        comment ? '' : match
      )
}

function listSourceFiles(sourceDir, languageFilePath) {
  return readdirSync(sourceDir, { recursive: true })
    .filter(
      (file) =>
        /\.(?:js|njk)$/.test(file) &&
        !file.endsWith('.test.js') &&
        path.resolve(sourceDir, file) !== path.resolve(languageFilePath)
    )
    .sort((a, b) => a.localeCompare(b))
}

// Any run of segments after the kind is taken, so a misspelt key is reported
// as unknown rather than passed over.
function buildUsePattern(prefix) {
  const prefixes = [prefix, 'shared']
    .map((start) => escapeRegExp(start))
    .join('|')
  return new RegExp(
    `(?<quote>['"\`])(?<group>(?:${prefixes})\\.(?:${COPY_KINDS.join('|')}))(?<rest>(?:\\.[\\w-]+)*)\\k<quote>`,
    'g'
  )
}

function readSourceFile(sourceDir, file, usePattern) {
  const source = readFileSync(path.join(sourceDir, file), 'utf-8')
  const keys = new Set()
  const groups = new Set()
  for (const { groups: use } of stripComments(file, source).matchAll(
    usePattern
  )) {
    if (use.rest) {
      keys.add(use.group + use.rest)
    } else {
      groups.add(use.group)
    }
  }

  return { file, keys: [...keys], groups: [...groups] }
}

function isInGroup(key, group) {
  return key.startsWith(`${group}.`)
}

function checkFile({ file, keys, groups }, knownKeys) {
  const unknown = keys.filter((key) => !knownKeys.has(key))
  const empty = groups.filter(
    (group) => ![...knownKeys].some((key) => isInGroup(key, group))
  )

  return [
    ...unknown.map(
      (key) => `${key} is used in ${file} but is in no language file`
    ),
    ...empty.map(
      (group) =>
        `${file} builds keys from "${group}" but the language file has none`
    )
  ]
}

function checkEntry(key, files, prefix) {
  const shape = new RegExp(
    String.raw`^${escapeRegExp(prefix)}\.(?:${COPY_KINDS.join('|')})(?:\.[a-z][A-Za-z0-9]*){1,2}$`
  )
  if (!shape.test(key)) {
    return [
      `${key} is not ${prefix}.<kind>.<field> or ${prefix}.<kind>.<field>.<scenario>, with a kind from ${COPY_KINDS.join(', ')}`
    ]
  }

  const isUsed = files.some(
    ({ keys, groups }) =>
      keys.includes(key) || groups.some((group) => isInGroup(key, group))
  )
  return isUsed ? [] : [`${key} is in the language file but nothing uses it`]
}

/**
 * Checks a repo's templates and JavaScript against its language file, for the
 * repo's own unit test: a key that is missing throws when its page renders.
 * A quoted `<prefix>.<kind>` counts as a use of every entry under it, as
 * errorText and errorMessages build the rest of the key at run time.
 * @param {object} options
 * @param {string} options.sourceDir - every .js and .njk file under it is read, tests aside
 * @param {string} options.languageFilePath
 * @param {{ [key: string]: CopyEntry }} options.entries - the language file's own entries
 * @param {string} options.prefix - what the repo's keys start with, for example cattle.death
 * @returns {string[]} the problems found, empty when there are none
 */
export function checkCopyKeys({
  sourceDir,
  languageFilePath,
  entries,
  prefix
}) {
  const knownKeys = new Set(Object.keys({ ...en, ...entries }))
  const usePattern = buildUsePattern(prefix)
  const files = listSourceFiles(sourceDir, languageFilePath).map((file) =>
    readSourceFile(sourceDir, file, usePattern)
  )

  return [
    ...files.flatMap((file) => checkFile(file, knownKeys)),
    ...Object.keys(entries).flatMap((key) => checkEntry(key, files, prefix))
  ]
}
