import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

import nunjucks from 'nunjucks'
import { describe, expect, test } from 'vitest'

import { sharedCopy } from '../../../copy/index.js'

const require = createRequire(import.meta.url)
const govukRoot = path.join(
  path.dirname(require.resolve('govuk-frontend/package.json')),
  'dist'
)
const layoutsRoot = path.dirname(fileURLToPath(import.meta.url))
const templatesRoot = path.dirname(layoutsRoot)
const componentsRoot = path.join(path.dirname(templatesRoot), 'components')
const environment = new nunjucks.Environment(
  new nunjucks.FileSystemLoader([templatesRoot, componentsRoot, govukRoot]),
  { autoescape: true, trimBlocks: true, lstripBlocks: true }
)
environment.addGlobal('copy', sharedCopy)
environment.addGlobal('getAssetPath', (asset) => `/${asset}`)

function render(context = {}) {
  return environment.render('layouts/base.njk', {
    isSignedIn: true,
    logoutUrl: '/sign-out',
    cookiesPath: '/cookies',
    navigation: [{ href: '/one', text: 'One' }],
    ...context
  })
}

function countOf(html, fragment) {
  return html.split(fragment).length - 1
}

describe('base layout', () => {
  test('ends the page title with the section, when there is one, and the service name', () => {
    // Act
    const html = render({ pageTitle: 'Holding details', sectionName: 'Cattle' })

    // Assert
    expect(html).toMatch(
      /<title[^>]*>\s*Holding details - Cattle - Livestock Information\s*<\/title>/
    )
  })

  test('names the service in the service navigation', () => {
    // Act
    const html = render({ serviceUrl: '/' })

    // Assert
    expect(html).toMatch(
      /<a href="\/" class="govuk-service-navigation__link">\s*Livestock Information\s*<\/a>/
    )
  })

  test('renders one header landmark wrapping the header and service navigation', () => {
    // Act
    const html = render()
    const headerStart = html.indexOf('<header class="govuk-template__header')
    const headerEnd = html.indexOf('</header>', headerStart)
    const headerHtml = html.slice(headerStart, headerEnd)

    // Assert
    expect(countOf(html, '<header class="govuk-template__header')).toBe(1)
    expect(headerHtml).toContain('govuk-header')
    expect(headerHtml).toContain('govuk-service-navigation')
    expect(headerHtml).toContain('govuk-phase-banner')
  })

  test('renders the alpha phase banner', () => {
    // Act
    const html = render()

    // Assert
    expect(html).toMatch(
      /<strong class="govuk-tag govuk-phase-banner__content__tag">\s*Alpha\s*<\/strong>/
    )
    expect(html).toContain(
      'This is a new service – your feedback will help us to improve it.'
    )
    expect(html).not.toContain('Steel Thread')
  })

  test('loads the data layer script then Google Tag Manager, ahead of the stylesheet, once analytics cookies are accepted', () => {
    // Act
    const html = render({
      gtmId: 'GTM-ABC1234',
      cookiesPolicy: { essential: true, analytics: true }
    })

    // Assert
    const dataLayerScript = html.indexOf(
      '<script src="/google-tag.js" data-analytics-consent="granted"></script>'
    )
    const googleTagManager = html.indexOf(
      '<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-ABC1234"></script>'
    )
    const stylesheet = html.indexOf('rel="stylesheet"')
    expect(dataLayerScript).toBeGreaterThan(-1)
    expect(googleTagManager).toBeGreaterThan(dataLayerScript)
    expect(stylesheet).toBeGreaterThan(googleTagManager)
    expect(countOf(html, 'google-tag.js')).toBe(1)
    expect(html).not.toContain('dataLayer')
  })

  test.each([
    ['no choice has been made', { gtmId: 'GTM-ABC1234', cookiesPolicy: null }],
    [
      'analytics cookies are rejected',
      {
        gtmId: 'GTM-ABC1234',
        cookiesPolicy: { essential: true, analytics: false }
      }
    ]
  ])(
    'loads the data layer script without the granted mark and without Google Tag Manager when %s',
    (_case, context) => {
      // Act
      const html = render(context)

      // Assert
      const dataLayerScript = html.indexOf(
        '<script src="/google-tag.js"></script>'
      )
      const stylesheet = html.indexOf('rel="stylesheet"')
      expect(dataLayerScript).toBeGreaterThan(-1)
      expect(stylesheet).toBeGreaterThan(dataLayerScript)
      expect(html).not.toContain('data-analytics-consent')
      expect(html).not.toContain('googletagmanager.com')
    }
  )

  test.each([null, undefined, false])(
    'writes nothing about Google when there is no container id (%s)',
    (gtmId) => {
      // Act
      const html = render({
        gtmId,
        cookiesPolicy: { essential: true, analytics: true }
      })

      // Assert
      expect(html).not.toContain('google-tag.js')
      expect(html).not.toContain('googletagmanager.com')
    }
  )

  test('shows the cookie banner when the hub has a container id and no choice has been made', () => {
    // Act
    const html = render({
      gtmId: 'GTM-ABC1234',
      cookiesPolicy: null,
      cookiesPath: '/cookies'
    })

    // Assert
    expect(html).toContain('data-module="lis-cookie-banner"')
    expect(html).toContain('action="/cookies"')
  })

  test.each([
    ['the hub has no container id', { gtmId: null, cookiesPolicy: null }],
    [
      'a choice has been made',
      {
        gtmId: 'GTM-ABC1234',
        cookiesPolicy: { essential: true, analytics: false }
      }
    ],
    [
      'the page is the cookies page',
      { gtmId: 'GTM-ABC1234', cookiesPolicy: null, isCookiesPage: true }
    ]
  ])('leaves the cookie banner out when %s', (_case, context) => {
    // Act
    const html = render(context)

    // Assert
    expect(html).not.toContain('govuk-cookie-banner')
  })

  test('renders one footer landmark wrapping the footer', () => {
    // Act
    const html = render()
    const footerStart = html.indexOf('<footer class="govuk-template__footer')
    const footerEnd = html.indexOf('</footer>', footerStart)

    // Assert
    expect(countOf(html, '<footer class="govuk-template__footer')).toBe(1)
    expect(html.slice(footerStart, footerEnd)).toContain('govuk-footer')
  })

  test('links to the privacy notice, the cookies page and the accessibility statement in the footer', () => {
    // Act
    const html = render({ cookiesPath: '/cookies' })

    // Assert
    expect(html).toMatch(
      /href="https:\/\/www\.gov\.uk\/help\/privacy-notice">\s*Privacy\s*<\/a>/
    )
    expect(html).toMatch(/href="\/cookies">\s*Cookies\s*<\/a>/)
    expect(html).toMatch(
      /href="https:\/\/www\.gov\.uk\/help\/accessibility-statement">\s*Accessibility statement\s*<\/a>/
    )
  })

  test('renders the sign out link when signed in', () => {
    // Act
    const html = render()

    // Assert
    expect(html).toContain(
      '<a class="govuk-service-navigation__link" href="/sign-out">Sign out</a>'
    )
  })

  test('does not render the sign out link when signed out', () => {
    // Act
    const html = render({ isSignedIn: false })

    // Assert
    expect(html).not.toContain('Sign out')
  })
})
