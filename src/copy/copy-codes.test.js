import path from 'node:path'

import { describe, expect, test } from 'vitest'

import { checkCopyCodes } from './check-codes.js'
import { en } from './en.js'

describe('copy codes', () => {
  test('every code used is in the language file, and every entry is used and quoted', () => {
    // Act
    const problems = checkCopyCodes({
      sourceDir: path.resolve(import.meta.dirname, '..'),
      languageFilePath: path.resolve(import.meta.dirname, 'en.js'),
      entries: en,
      block: { from: 'LRS-0001', to: 'LRS-0499' }
    })

    // Assert
    expect(problems).toEqual([])
  })
})
