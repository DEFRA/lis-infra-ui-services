import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, test, vi } from 'vitest'

import { checkCopyKeys } from './check-keys.js'

vi.mock('./en.js', () => ({
  en: { 'shared.title.serviceName': 'Livestock Information' }
}))

const fixturesRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../test/fixtures/copy'
)

describe('checkCopyKeys()', () => {
  test('finds nothing wrong in a clean tree', () => {
    // Arrange
    const sourceDir = path.join(fixturesRoot, 'clean')
    const entries = {
      'fixture.page.title.deaths': 'Deaths reported for {cph}',
      'fixture.page.hint.keeper': 'You can’t change the keeper',
      'fixture.page.error.dateOfDeath.required': 'Enter the date of death',
      'fixture.page.error.earTag.required': 'Enter the ear tag number',
      'fixture.page.body.total': {
        html: '<strong>{total}</strong> holdings match'
      }
    }

    // Act
    const problems = checkCopyKeys({
      sourceDir,
      languageFilePath: path.join(sourceDir, 'copy/en.js'),
      entries,
      prefix: 'fixture.page'
    })

    // Assert
    expect(problems).toEqual([])
  })

  test('reports a used key that is in no language file', () => {
    // Arrange
    const sourceDir = path.join(fixturesRoot, 'unknown-key')
    const entries = {}

    // Act
    const problems = checkCopyKeys({
      sourceDir,
      languageFilePath: path.join(sourceDir, 'copy/en.js'),
      entries,
      prefix: 'fixture.page'
    })

    // Assert
    expect(problems).toEqual([
      'fixture.page.title.missing is used in page.njk but is in no language file'
    ])
  })

  test('a key in a comment is not a use', () => {
    // Arrange
    const sourceDir = path.join(fixturesRoot, 'unused')
    const entries = { 'fixture.page.title.deaths': 'Deaths' }

    // Act
    const problems = checkCopyKeys({
      sourceDir,
      languageFilePath: path.join(sourceDir, 'copy/en.js'),
      entries,
      prefix: 'fixture.page'
    })

    // Assert
    expect(problems).toEqual([
      'fixture.page.title.deaths is in the language file but nothing uses it'
    ])
  })

  test('reports a group with no entries under it', () => {
    // Arrange
    const sourceDir = path.join(fixturesRoot, 'empty-group')
    const entries = {}

    // Act
    const problems = checkCopyKeys({
      sourceDir,
      languageFilePath: path.join(sourceDir, 'copy/en.js'),
      entries,
      prefix: 'fixture.page'
    })

    // Assert
    expect(problems).toEqual([
      'view-model.js builds keys from "fixture.page.error" but the language file has none'
    ])
  })

  test('reports entries that are not of the shape, or of an unknown kind', () => {
    // Arrange
    const sourceDir = path.join(fixturesRoot, 'bad-shape')
    const entries = {
      'fixture.page.title.deaths': 'Deaths',
      'fixture.page.hintText.sex': 'Sex',
      'fixture.page.title': 'Deaths',
      'fixture.page.error.sex.required.today': 'Sex',
      'other.page.title.deaths': 'Deaths'
    }

    // Act
    const problems = checkCopyKeys({
      sourceDir,
      languageFilePath: path.join(sourceDir, 'copy/en.js'),
      entries,
      prefix: 'fixture.page'
    })

    // Assert
    expect(problems).toEqual([
      'fixture.page.hintText.sex is not fixture.page.<kind>.<field> or fixture.page.<kind>.<field>.<scenario>, with a kind from title, heading, label, hint, error, body, inset, warning, panel, notification',
      'fixture.page.title is not fixture.page.<kind>.<field> or fixture.page.<kind>.<field>.<scenario>, with a kind from title, heading, label, hint, error, body, inset, warning, panel, notification',
      'fixture.page.error.sex.required.today is not fixture.page.<kind>.<field> or fixture.page.<kind>.<field>.<scenario>, with a kind from title, heading, label, hint, error, body, inset, warning, panel, notification',
      'other.page.title.deaths is not fixture.page.<kind>.<field> or fixture.page.<kind>.<field>.<scenario>, with a kind from title, heading, label, hint, error, body, inset, warning, panel, notification'
    ])
  })

  test('a group literal marks its entries used', () => {
    // Arrange
    const sourceDir = mkdtempSync(path.join(tmpdir(), 'ui-services-copy-'))
    writeFileSync(
      path.join(sourceDir, 'view-model.js'),
      "const prefix = 'fixture.page.error'"
    )

    // Act
    const problems = checkCopyKeys({
      sourceDir,
      languageFilePath: path.join(sourceDir, 'en.js'),
      entries: {
        'fixture.page.error.sex.required': 'Select the sex',
        'fixture.page.title.deaths': 'Deaths'
      },
      prefix: 'fixture.page'
    })
    rmSync(sourceDir, { recursive: true, force: true })

    // Assert
    expect(problems).toEqual([
      'fixture.page.title.deaths is in the language file but nothing uses it'
    ])
  })

  test('a shared. key used by an app is known', () => {
    // Arrange
    const sourceDir = mkdtempSync(path.join(tmpdir(), 'ui-services-copy-'))
    writeFileSync(
      path.join(sourceDir, 'page.njk'),
      "{{ copy('shared.title.serviceName') }}{{ copy('shared.title.missing') }}"
    )

    // Act
    const problems = checkCopyKeys({
      sourceDir,
      languageFilePath: path.join(sourceDir, 'en.js'),
      entries: {},
      prefix: 'fixture.page'
    })
    rmSync(sourceDir, { recursive: true, force: true })

    // Assert
    expect(problems).toEqual([
      'shared.title.missing is used in page.njk but is in no language file'
    ])
  })

  test('reports a used key with too many segments or a hyphen', () => {
    // Arrange
    const sourceDir = mkdtempSync(path.join(tmpdir(), 'ui-services-copy-'))
    writeFileSync(
      path.join(sourceDir, 'page.njk'),
      "{{ copy('fixture.page.error.a.b.c') }}{{ copy('fixture.page.error.ear-tag') }}"
    )

    // Act
    const problems = checkCopyKeys({
      sourceDir,
      languageFilePath: path.join(sourceDir, 'en.js'),
      entries: {},
      prefix: 'fixture.page'
    })
    rmSync(sourceDir, { recursive: true, force: true })

    // Assert
    expect(problems).toEqual([
      'fixture.page.error.a.b.c is used in page.njk but is in no language file',
      'fixture.page.error.ear-tag is used in page.njk but is in no language file'
    ])
  })

  test('test files and the language file are not read', () => {
    // Arrange
    const sourceDir = mkdtempSync(path.join(tmpdir(), 'ui-services-copy-'))
    writeFileSync(
      path.join(sourceDir, 'view-model.test.js'),
      "expect(key).toBe('fixture.page.title.missing')"
    )
    writeFileSync(
      path.join(sourceDir, 'en.js'),
      "export const en = { 'fixture.page.title.deaths': 'Deaths' }"
    )

    // Act
    const problems = checkCopyKeys({
      sourceDir,
      languageFilePath: path.join(sourceDir, 'en.js'),
      entries: { 'fixture.page.title.deaths': 'Deaths' },
      prefix: 'fixture.page'
    })
    rmSync(sourceDir, { recursive: true, force: true })

    // Assert
    expect(problems).toEqual([
      'fixture.page.title.deaths is in the language file but nothing uses it'
    ])
  })
})
