import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import nunjucks from 'nunjucks'
import { sharedCopy } from '../copy/index.js'
import { createNunjucksConfig } from './plugin.js'

vi.mock('nunjucks')

const mocks = {
  nunjucksConfigure: vi.mocked(nunjucks.configure)
}

function createProjectRoot() {
  const root = mkdtempSync(path.join(tmpdir(), 'ui-services-nunjucks-'))

  writeFileSync(
    path.join(root, 'package.json'),
    JSON.stringify({ dependencies: {} })
  )
  mkdirSync(path.join(root, 'node_modules/govuk-frontend'), {
    recursive: true
  })
  writeFileSync(
    path.join(root, 'node_modules/govuk-frontend/package.json'),
    '{}'
  )

  return root
}

describe('createNunjucksConfig()', () => {
  let projectRoot

  beforeEach(() => {
    vi.clearAllMocks()
    projectRoot = createProjectRoot()
    mocks.nunjucksConfigure.mockReturnValue({
      addGlobal: vi.fn(),
      addFilter: vi.fn()
    })
  })

  afterEach(() => {
    rmSync(projectRoot, { recursive: true, force: true })
  })

  test('builds a config for a hub when no moduleId is given', () => {
    // Arrange
    const config = {
      get: vi.fn((key) => (key === 'root' ? projectRoot : false))
    }

    // Act
    const nunjucksConfig = createNunjucksConfig({
      config,
      logger: {}
    })

    // Assert
    expect(nunjucksConfig.plugin).toBeDefined()
  })

  test('exposes PERMISSIONS to templates as a global', () => {
    // Arrange
    const addGlobal = vi.fn()
    mocks.nunjucksConfigure.mockReturnValueOnce({
      addGlobal,
      addFilter: vi.fn()
    })
    const config = {
      get: vi.fn((key) => (key === 'root' ? projectRoot : false))
    }

    // Act
    createNunjucksConfig({
      config,
      logger: {}
    })

    // Assert
    expect(addGlobal).toHaveBeenCalledWith(
      'PERMISSIONS',
      expect.objectContaining({ backOffice: 'lis-perm-back-office' })
    )
  })

  test('passes the errorPages links through to the view context', () => {
    // Arrange
    const config = {
      get: vi.fn((key) => (key === 'root' ? projectRoot : false))
    }
    const errorPages = {
      contactHref: 'https://example.com/contact'
    }

    // Act
    const nunjucksConfig = createNunjucksConfig({
      config,
      logger: {},
      errorPages
    })
    const context = nunjucksConfig.options.context({ headers: {}, path: '/' })

    // Assert
    expect(context.errorPages).toEqual(errorPages)
  })

  test("gives templates ui-services' own copy when no lookup is passed", () => {
    // Arrange
    const addGlobal = vi.fn()
    mocks.nunjucksConfigure.mockReturnValueOnce({
      addGlobal,
      addFilter: vi.fn()
    })
    const config = {
      get: vi.fn((key) => (key === 'root' ? projectRoot : false))
    }

    // Act
    createNunjucksConfig({ config, logger: {} })

    // Assert
    expect(addGlobal).toHaveBeenCalledWith('copy', sharedCopy)
  })

  test('gives templates the lookup it is passed', () => {
    // Arrange
    const addGlobal = vi.fn()
    mocks.nunjucksConfigure.mockReturnValueOnce({
      addGlobal,
      addFilter: vi.fn()
    })
    const config = {
      get: vi.fn((key) => (key === 'root' ? projectRoot : false))
    }
    const copy = () => 'Holding details'

    // Act
    createNunjucksConfig({ config, logger: {}, copy })

    // Assert
    expect(addGlobal).toHaveBeenCalledWith('copy', copy)
  })

  test('refuses a copy that is not a lookup', () => {
    // Arrange
    const config = {
      get: vi.fn((key) => (key === 'root' ? projectRoot : false))
    }
    const copy = { 'cattle.death.title.holdingDetails': 'Holding details' }

    // Act
    let error
    try {
      createNunjucksConfig({ config, logger: {}, copy })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error).toBeInstanceOf(TypeError)
    expect(error.message).toBe(
      'createNunjucksConfig() copy must come from createCopy()'
    )
  })
})
