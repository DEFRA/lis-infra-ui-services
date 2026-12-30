import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, test } from 'vitest'

import { checkCopyCodes } from './check-codes.js'

const fixturesRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../test/fixtures/copy'
)
const block = { from: 'LRS-3000', to: 'LRS-3499' }

describe('checkCopyCodes()', () => {
  test('finds nothing wrong in a clean tree, skipping the language file', () => {
    // Arrange
    const sourceDir = path.join(fixturesRoot, 'clean')
    const entries = {
      'LRS-3001': 'Deaths reported for {cph}',
      'LRS-3002': 'You can’t change the keeper',
      'LRS-3003': { html: '<strong>{total}</strong> holdings match' }
    }

    // Act
    const problems = checkCopyCodes({
      sourceDir,
      languageFilePath: path.join(sourceDir, 'copy/en.js'),
      entries,
      block
    })

    // Assert
    expect(problems).toEqual([])
  })

  test('reports a used code that is in no language file', () => {
    // Arrange
    const sourceDir = path.join(fixturesRoot, 'unknown-code')
    const entries = {}

    // Act
    const problems = checkCopyCodes({
      sourceDir,
      languageFilePath: path.join(sourceDir, 'copy/en.js'),
      entries,
      block
    })

    // Assert
    expect(problems).toEqual([
      'LRS-3999 is used in page.njk but is in no language file'
    ])
  })

  test('reports an entry nothing uses, a comment not being a use', () => {
    // Arrange
    const sourceDir = path.join(fixturesRoot, 'comment-only')
    const entries = { 'LRS-3001': 'Deaths reported' }

    // Act
    const problems = checkCopyCodes({
      sourceDir,
      languageFilePath: path.join(sourceDir, 'copy/en.js'),
      entries,
      block
    })

    // Assert
    expect(problems).toEqual([
      'LRS-3001 is in the language file but nothing uses it'
    ])
  })

  test("reports an entry outside the repo's block", () => {
    // Arrange
    const sourceDir = path.join(fixturesRoot, 'comment-only')
    const entries = {
      'LRS-0450': 'Deaths reported',
      'LRS-3001': 'Deaths reported'
    }

    // Act
    const problems = checkCopyCodes({
      sourceDir,
      languageFilePath: path.join(sourceDir, 'copy/en.js'),
      entries,
      block
    })

    // Assert
    expect(problems).toEqual([
      'LRS-0450 is in the language file but nothing uses it',
      "LRS-0450 is outside this repo's block, LRS-3000 to LRS-3499",
      'LRS-3001 is in the language file but nothing uses it'
    ])
  })

  test('reports a file that uses a code with no comment quoting it', () => {
    // Arrange
    const sourceDir = path.join(fixturesRoot, 'unquoted')
    const entries = { 'LRS-3001': 'Deaths reported' }

    // Act
    const problems = checkCopyCodes({
      sourceDir,
      languageFilePath: path.join(sourceDir, 'copy/en.js'),
      entries,
      block
    })

    // Assert
    expect(problems).toEqual([
      'page.njk uses LRS-3001 with no comment quoting it',
      'view-model.js uses LRS-3001 with no comment quoting it'
    ])
  })

  test('reports a comment whose words are not in the message', () => {
    // Arrange
    const sourceDir = path.join(fixturesRoot, 'misquoted')
    const entries = { 'LRS-3001': 'Deaths reported' }

    // Act
    const problems = checkCopyCodes({
      sourceDir,
      languageFilePath: path.join(sourceDir, 'copy/en.js'),
      entries,
      block
    })

    // Assert
    expect(problems).toEqual([
      'page.njk quotes LRS-3001 as "Births reported", which is not in its message',
      'view-model.js quotes LRS-3001 as "Births reported", which is not in its message'
    ])
  })

  test('reports a comment left quoting a code that has gone', () => {
    // Arrange
    const sourceDir = path.join(fixturesRoot, 'comment-only')
    const entries = {}

    // Act
    const problems = checkCopyCodes({
      sourceDir,
      languageFilePath: path.join(sourceDir, 'copy/en.js'),
      entries,
      block
    })

    // Assert
    expect(problems).toEqual([
      'page.njk quotes LRS-3001 as "Deaths reported", which is not in its message',
      'view-model.js quotes LRS-3001 as "Deaths reported", which is not in its message'
    ])
  })

  test('does not read unit tests', () => {
    // Arrange
    const sourceDir = mkdtempSync(path.join(tmpdir(), 'ui-services-copy-'))
    writeFileSync(
      path.join(sourceDir, 'view-model.test.js'),
      "expect(code).toBe('LRS-3999')"
    )

    // Act
    const problems = checkCopyCodes({
      sourceDir,
      languageFilePath: path.join(sourceDir, 'copy/en.js'),
      entries: {},
      block
    })
    rmSync(sourceDir, { recursive: true, force: true })

    // Assert
    expect(problems).toEqual([])
  })
})
