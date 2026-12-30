import path from 'node:path'
import { fileURLToPath } from 'node:url'

import nunjucks from 'nunjucks'
import { describe, expect, test } from 'vitest'

import { sharedCopy } from '../../../copy/index.js'

const componentRoot = path.dirname(fileURLToPath(import.meta.url))
const environment = new nunjucks.Environment(
  new nunjucks.FileSystemLoader([path.dirname(componentRoot)]),
  { autoescape: true, trimBlocks: true, lstripBlocks: true }
)
environment.addGlobal('copy', sharedCopy)

function render(params) {
  return environment.renderString(
    '{% from "sub-navigation/macro.njk" import lisSubNavigation %}{{ lisSubNavigation(params) }}',
    { params }
  )
}

describe('lisSubNavigation()', () => {
  test('is labelled as the secondary navigation when no label is given', () => {
    // Act
    const html = render({ items: [{ text: 'Overview', href: '/overview' }] })

    // Assert
    expect(html).toContain(
      '<nav class="lis-sub-navigation" aria-label="Secondary navigation region">'
    )
  })

  test('uses the label it is given', () => {
    // Act
    const html = render({
      label: 'Holding',
      items: [{ text: 'Overview', href: '/overview' }]
    })

    // Assert
    expect(html).toContain('aria-label="Holding"')
    expect(html).not.toContain('Secondary navigation region')
  })
})
