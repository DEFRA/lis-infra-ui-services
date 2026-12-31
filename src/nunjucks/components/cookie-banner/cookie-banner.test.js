import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

import nunjucks from 'nunjucks'
import { describe, expect, test } from 'vitest'

import { sharedCopy } from '../../../copy/index.js'

const componentRoot = path.dirname(fileURLToPath(import.meta.url))
const govukRoot = path.join(
  path.dirname(
    createRequire(import.meta.url).resolve('govuk-frontend/package.json')
  ),
  'dist'
)
const environment = new nunjucks.Environment(
  new nunjucks.FileSystemLoader([path.dirname(componentRoot), govukRoot]),
  { autoescape: true, trimBlocks: true, lstripBlocks: true }
)
environment.addGlobal('copy', sharedCopy)

function render(params) {
  return environment.renderString(
    '{% from "cookie-banner/macro.njk" import lisCookieBanner %}{{ lisCookieBanner(params) }}',
    { params }
  )
}

describe('lisCookieBanner()', () => {
  test('renders the banner region for the cookie banner script to enhance', () => {
    // Act
    const html = render({ cookiesPath: '/cookies' })

    // Assert
    expect(html).toContain(
      '<div class="govuk-cookie-banner" data-nosnippet role="region" aria-label="Cookies on Livestock Information" data-module="lis-cookie-banner">'
    )
    expect(html).toContain('Cookies on Livestock Information</h2>')
    expect(html).toContain(
      '<p class="govuk-body">We use some essential cookies to make this service work.</p>'
    )
    expect(html).toContain(
      '<p class="govuk-body">We’d also like to use analytics cookies so we can understand how you use the service and make improvements.</p>'
    )
  })

  test('asks the question in a form that posts the choice to the cookies page without JavaScript', () => {
    // Act
    const html = render({ cookiesPath: '/cookies' })

    // Assert
    expect(html).toContain(
      '<form method="post" action="/cookies" class="govuk-cookie-banner__message govuk-width-container" data-cookie-banner-question>'
    )
    expect(html).toMatch(
      /<button type="submit" value="yes" name="analytics"[^>]*>\s*Accept analytics cookies\s*<\/button>/
    )
    expect(html).toMatch(
      /<button type="submit" value="no" name="analytics"[^>]*>\s*Reject analytics cookies\s*<\/button>/
    )
    expect(html).toContain(
      '<a class="govuk-link" href="/cookies">View cookies</a>'
    )
  })

  test('renders the confirmation hidden, with a link to change the choice and a button to hide it', () => {
    // Act
    const html = render({ cookiesPath: '/cookies' })

    // Assert
    expect(html).toContain(
      '<div class="govuk-cookie-banner__message govuk-width-container" role="alert" hidden data-cookie-banner-confirmation>'
    )
    expect(html).toContain(
      '<p class="govuk-body">You’ve <span data-cookie-banner-decision>accepted</span> analytics cookies. You can <a class="govuk-link" href="/cookies">change your cookie settings</a> at any time.</p>'
    )
    expect(html).toMatch(
      /<button type="button"[^>]*data-cookie-banner-hide[^>]*>\s*Hide cookie message\s*<\/button>/
    )
  })

  test('links to the cookies path it is given', () => {
    // Act
    const html = render({ cookiesPath: '/somewhere/cookies' })

    // Assert
    expect(html.split('"/somewhere/cookies"')).toHaveLength(4)
  })
})
