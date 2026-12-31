import path from 'node:path'
import { fileURLToPath } from 'node:url'

import nunjucks from 'nunjucks'
import { describe, expect, test } from 'vitest'

import { sharedCopy } from '../../../copy/index.js'

const routesRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
)
const layoutFixtureRoot = path.resolve(
  routesRoot,
  '../../../test/fixtures/nunjucks'
)
const environment = new nunjucks.Environment(
  new nunjucks.FileSystemLoader([routesRoot, layoutFixtureRoot]),
  { autoescape: true, trimBlocks: true, lstripBlocks: true }
)
environment.addGlobal('copy', sharedCopy)

const errorPages = {
  contactHref: 'https://example.com/contact',
  homeHref: '/home',
  getStartedHref: '/start'
}

function render(view, context = {}) {
  return environment.render(view, {
    errorPages,
    ...context
  })
}

function textOf(html) {
  return html
    .replaceAll(/<[^<>]*>/g, '')
    .replaceAll(/\s+/g, ' ')
    .trim()
}

describe('error pages', () => {
  test('page not found shows the heading and the two sentences', () => {
    // Arrange
    const context = { pageTitle: 'Page not found' }

    // Act
    const html = render('error/page-not-found.njk', context)

    // Assert
    expect(html).toContain(
      '<title>Page not found - Livestock Information</title>'
    )
    expect(html).toContain('<h1 class="govuk-heading-l">Page not found</h1>')
    expect(html).toContain(
      '<p class="govuk-body">Sorry, we could not find the page you were looking for.</p>'
    )
    expect(html).toContain(
      '<p class="govuk-body">You might find what you&#39;re looking for by visiting:</p>'
    )
  })

  test('page not found links Home page and Get started to /, and GOV.UK to https://www.gov.uk/', () => {
    // Act
    const html = render('error/page-not-found.njk')

    // Assert
    expect(html).toContain('<ul class="govuk-list">')
    expect(html).toContain(
      '<li><a class="govuk-link" href="/">Home page</a></li>'
    )
    expect(html).toContain(
      '<li><a class="govuk-link" href="/">Get started</a></li>'
    )
    expect(html).toContain(
      '<li><a class="govuk-link" href="https://www.gov.uk/">GOV.UK</a></li>'
    )
  })

  test('page not found links contact our support team to errorPages.contactHref', () => {
    // Act
    const html = render('error/page-not-found.njk')

    // Assert
    expect(textOf(html)).toContain(
      'If you cannot find the information you need, contact our support team.'
    )
    expect(html).toContain(
      '<a class="govuk-link" href="https://example.com/contact">contact our support team</a>.'
    )
  })

  test('page not found no longer shows the web address guidance', () => {
    // Act
    const html = render('error/page-not-found.njk')

    // Assert
    expect(html).not.toContain('web address')
    expect(html).not.toContain('British Cattle Movement Service (BCMS)')
  })

  test('not authorised offers a sign in button when signInHref is given', () => {
    // Arrange
    const context = { signInHref: '/auth/login' }

    // Act
    const html = render('error/not-authorised.njk', context)

    // Assert
    expect(html).toContain(
      '<a href="/auth/login" role="button" draggable="false" class="govuk-button" data-module="govuk-button">Sign in</a>'
    )
  })

  test('not authorised has no sign in button without signInHref', () => {
    // Arrange
    const context = {}

    // Act
    const html = render('error/not-authorised.njk', context)

    // Assert
    expect(html).not.toContain('govuk-button')
    expect(html).not.toContain('Sign in')
  })

  test('not authorised offers a sign out button when signOutHref is given', () => {
    // Arrange
    const context = { signOutHref: '/signout' }

    // Act
    const html = render('error/not-authorised.njk', context)

    // Assert
    expect(html).toContain(
      '<a href="/signout" role="button" draggable="false" class="govuk-button" data-module="govuk-button">Sign out</a>'
    )
    expect(html).not.toContain('Sign in')
  })

  test('not authorised prefers sign out over sign in when both are given', () => {
    // Arrange
    const context = { signInHref: '/auth/login', signOutHref: '/signout' }

    // Act
    const html = render('error/not-authorised.njk', context)

    // Assert
    expect(html).toContain('href="/signout"')
    expect(html).toContain('Sign out')
    expect(html).not.toContain('Sign in')
    expect(html).not.toContain('/auth/login')
  })

  test('not authorised shows the heading and the support link', () => {
    // Arrange
    const context = {
      pageTitle: 'Sorry, you are not authorised to view this page'
    }

    // Act
    const html = render('error/not-authorised.njk', context)

    // Assert
    expect(html).toContain(
      '<title>Sorry, you are not authorised to view this page - Livestock Information</title>'
    )
    expect(html).toContain(
      '<h1 class="govuk-heading-l">Sorry, you are not authorised to view this page</h1>'
    )
    expect(textOf(html)).toContain(
      'Check your details are correct and try again. If you think this is incorrect contact our support team.'
    )
    expect(html).toContain(
      '<a class="govuk-link" href="https://example.com/contact">contact our support team</a>'
    )
  })

  test('problem with the service shows the heading and the BCMS link', () => {
    // Arrange
    const context = { pageTitle: 'Sorry, there is a problem with the service' }

    // Act
    const html = render('error/problem-with-service.njk', context)

    // Assert
    expect(html).toContain(
      '<title>Sorry, there is a problem with the service - Livestock Information</title>'
    )
    expect(html).toContain(
      '<h1 class="govuk-heading-l">Sorry, there is a problem with the service</h1>'
    )
    expect(textOf(html)).toContain(
      'Try again later. Contact the British Cattle Movement Service (BCMS) if you need to speak to someone about your account.'
    )
    expect(html).toContain(
      '<a class="govuk-link" href="https://example.com/contact">British Cattle Movement Service (BCMS)</a>'
    )
  })

  test('service unavailable shows when the service will be available again', () => {
    // Arrange
    const context = {
      pageTitle: 'Sorry, the service is unavailable',
      availableFrom: '9am on Monday 19 November 2026'
    }

    // Act
    const html = render('error/service-unavailable.njk', context)

    // Assert
    expect(html).toContain(
      '<title>Sorry, the service is unavailable - Livestock Information</title>'
    )
    expect(html).toContain(
      '<h1 class="govuk-heading-l">Sorry, the service is unavailable</h1>'
    )
    expect(textOf(html)).toContain(
      'You will be able to use the service from 9am on Monday 19 November 2026. Contact the British Cattle Movement Service (BCMS) if you need to speak to someone about your account.'
    )
    expect(html).toContain(
      '<a class="govuk-link" href="https://example.com/contact">British Cattle Movement Service (BCMS)</a>'
    )
  })

  test('service unavailable says later when no time is given', () => {
    // Arrange
    const context = { pageTitle: 'Sorry, the service is unavailable' }

    // Act
    const html = render('error/service-unavailable.njk', context)

    // Assert
    expect(html).toContain(
      '<h1 class="govuk-heading-l">Sorry, the service is unavailable</h1>'
    )
    expect(textOf(html)).toContain(
      'You will be able to use the service later. Contact the British Cattle Movement Service (BCMS) if you need to speak to someone about your account.'
    )
    expect(html).not.toContain('You will be able to use the service from')
  })

  test('currently unavailable shows the heading, the context sentence and the refresh line, and no link', () => {
    // Arrange
    const context = {
      pageTitle: 'Sorry, there is a problem with the service',
      context: 'Holding details'
    }

    // Act
    const html = render('error/currently-unavailable.njk', context)

    // Assert
    expect(html).toContain(
      '<title>Sorry, there is a problem with the service - Livestock Information</title>'
    )
    expect(html).toContain(
      '<h1 class="govuk-heading-l">Sorry, there is a problem with the service</h1>'
    )
    expect(html).toContain(
      '<p class="govuk-body">Holding details are currently unavailable.</p>'
    )
    expect(html).toContain(
      '<p class="govuk-body">Refresh the page in your browser or try again later.</p>'
    )
    expect(html).not.toContain('<a ')
    expect(html).not.toContain('govuk-button')
  })

  test('currently unavailable escapes the context', () => {
    // Arrange
    const context = { context: '<script>alert(1)</script>' }

    // Act
    const html = render('error/currently-unavailable.njk', context)

    // Assert
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(html).not.toContain('<script>alert(1)</script>')
  })
})
