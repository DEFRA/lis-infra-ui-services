import path from 'node:path'

import { describe, expect, test } from 'vitest'

import { checkCopyKeys } from './check-keys.js'
import { en } from './en.js'

describe('copy keys', () => {
  test('every key used is in the language file, every entry is used, and every key is shared.<kind>.<field>[.<scenario>]', () => {
    // Act
    const problems = checkCopyKeys({
      sourceDir: path.resolve(import.meta.dirname, '..'),
      languageFilePath: path.resolve(import.meta.dirname, 'en.js'),
      entries: en,
      prefix: 'shared'
    })

    // Assert
    expect(problems).toEqual([])
  })
})
