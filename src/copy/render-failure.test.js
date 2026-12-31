import path from 'node:path'
import { fileURLToPath } from 'node:url'

import hapi from '@hapi/hapi'
import { afterEach, describe, expect, test, vi } from 'vitest'

import { catchAll } from '../errors/index.js'
import { createNunjucksConfig } from '../nunjucks/plugin.js'
import { createCopy } from './create-copy.js'

// The shared logger's methods are getters, so it cannot be spied on.
const { logger } = vi.hoisted(() => ({
  logger: { error: vi.fn(), warn: vi.fn() }
}))

vi.mock('@defra/lis-hubs-infra-core', () => ({ logger }))

const configValues = {
  root: path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../test/fixtures/copy/app'
  ),
  assetPath: '/public',
  serviceName: 'Example service',
  isProduction: false,
  'nunjucks.watch': false,
  'nunjucks.noCache': true
}
const config = { get: (key) => configValues[key] }

let server

async function createServer(handler) {
  const copy = createCopy()
  server = hapi.server({ debug: false })
  await server.register(createNunjucksConfig({ config, logger, copy }))
  server.ext('onPreResponse', catchAll)
  server.route({
    method: 'GET',
    path: '/',
    handler: (_request, h) => handler(h, copy)
  })

  return server
}

describe('a key that is in no language file', () => {
  afterEach(async () => {
    vi.clearAllMocks()
    await server?.stop()
    server = undefined
  })

  test("in a template gives hapi's bare 500, which the error pages cannot catch", async () => {
    // Arrange
    await createServer((h) => h.view('missing-code/index'))

    // Act
    const response = await server.inject({ method: 'GET', url: '/' })

    // Assert
    expect(response.statusCode).toBe(500)
    expect(response.headers['content-type']).toContain('application/json')
    expect(JSON.parse(response.payload)).toEqual({
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'An internal server error occurred'
    })
  })

  test('in a handler gives the problem with the service page', async () => {
    // Arrange
    await createServer((_h, copy) => copy('cattle.death.title.missing'))

    // Act
    const response = await server.inject({ method: 'GET', url: '/' })

    // Assert
    expect(response.statusCode).toBe(500)
    expect(response.headers['content-type']).toContain('text/html')
    expect(response.payload).toContain(
      'Sorry, there is a problem with the service'
    )
  })
})
