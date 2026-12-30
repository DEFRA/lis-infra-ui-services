import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { en } from './en.js'

/** @import { CopyEntry } from './create-copy.js' */

const CODE_PATTERN = /LRS-\d+/g
const QUOTE_PATTERN = /(LRS-\d{4})[ \t]+(\S.*)$/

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

function squash(text) {
  return text.replaceAll(/\s+/g, ' ').trim()
}

function splitComments(file, source) {
  const comments = []
  const takeComment = (comment) => {
    comments.push(comment)
    return ''
  }
  const code = file.endsWith('.njk')
    ? source.replaceAll(NUNJUCKS_COMMENT, takeComment)
    : source.replaceAll(JS_COMMENT_OR_LITERAL, (match, comment) =>
        comment ? takeComment(comment) : match
      )

  return { code, comments }
}

function getQuotes(comment) {
  return comment
    .replace(/-?#\}$|\*\/$/, '')
    .split('\n')
    .flatMap((line) => {
      const [, code, rest] = QUOTE_PATTERN.exec(line) ?? []
      const words = squash(rest ?? '')
        .replace(/(?:\.{3}|…)$/, '')
        .trimEnd()
      return words ? [{ code, words }] : []
    })
}

function readSourceFile(sourceDir, file) {
  const source = readFileSync(path.join(sourceDir, file), 'utf-8')
  const { code, comments } = splitComments(file, source)

  return {
    file,
    usedCodes: [...new Set(code.match(CODE_PATTERN))],
    quotes: comments.flatMap(getQuotes)
  }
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

function checkFile({ file, usedCodes, quotes }, messages) {
  const unknown = usedCodes.filter((code) => !messages.has(code))
  const unquoted = usedCodes.filter(
    (code) => messages.has(code) && !quotes.some((quote) => quote.code === code)
  )
  const misquotes = quotes.filter(
    ({ code, words }) =>
      !unknown.includes(code) && !messages.get(code)?.includes(words)
  )

  return [
    ...unknown.map(
      (code) => `${code} is used in ${file} but is in no language file`
    ),
    ...unquoted.map(
      (code) => `${file} uses ${code} with no comment quoting it`
    ),
    ...misquotes.map(
      ({ code, words }) =>
        `${file} quotes ${code} as "${words}", which is not in its message`
    )
  ]
}

function checkEntry(code, usedCodes, block) {
  const problems = []
  if (!usedCodes.has(code)) {
    problems.push(`${code} is in the language file but nothing uses it`)
  }
  if (code < block.from || code > block.to) {
    problems.push(
      `${code} is outside this repo's block, ${block.from} to ${block.to}`
    )
  }
  return problems
}

/**
 * Checks a repo's templates and JavaScript against its language file, for the
 * repo's own unit test: a code that is missing throws when its page renders.
 * @param {object} options
 * @param {string} options.sourceDir - every .js and .njk file under it is read, tests aside
 * @param {string} options.languageFilePath
 * @param {{ [code: string]: CopyEntry }} options.entries - the language file's own entries
 * @param {{ from: string, to: string }} options.block - the repo's first and last code
 * @returns {string[]} the problems found, empty when there are none
 */
export function checkCopyCodes({
  sourceDir,
  languageFilePath,
  entries,
  block
}) {
  const messages = new Map(
    Object.entries({ ...en, ...entries }).map(([code, entry]) => [
      code,
      squash(entry.html ?? entry)
    ])
  )
  const files = listSourceFiles(sourceDir, languageFilePath).map((file) =>
    readSourceFile(sourceDir, file)
  )
  const usedCodes = new Set(files.flatMap((file) => file.usedCodes))

  return [
    ...files.flatMap((file) => checkFile(file, messages)),
    ...Object.keys(entries).flatMap((code) =>
      checkEntry(code, usedCodes, block)
    )
  ]
}
