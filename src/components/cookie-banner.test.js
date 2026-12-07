// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://front-office.lis.test/" }
import { createAll } from 'govuk-frontend'
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'

import { CookieBanner } from './cookie-banner.js'

function renderBanner() {
  document.body.innerHTML = `
    <div class="govuk-cookie-banner" data-module="lis-cookie-banner">
      <form method="post" action="/cookies" data-cookie-banner-question>
        <button type="submit" name="analytics" value="yes">Accept</button>
        <button type="submit" name="analytics" value="no">Reject</button>
      </form>
      <div hidden data-cookie-banner-confirmation>
        <p>You’ve <span data-cookie-banner-decision>accepted</span> analytics cookies.</p>
        <button type="button" data-cookie-banner-hide>Hide</button>
      </div>
    </div>
  `
  createAll(CookieBanner)

  return {
    $root: document.querySelector('.govuk-cookie-banner'),
    $question: document.querySelector('[data-cookie-banner-question]'),
    $confirmation: document.querySelector('[data-cookie-banner-confirmation]'),
    $decision: document.querySelector('[data-cookie-banner-decision]'),
    $accept: document.querySelector('button[value="yes"]'),
    $reject: document.querySelector('button[value="no"]'),
    $hide: document.querySelector('[data-cookie-banner-hide]')
  }
}

const ANALYTICS_COOKIES = ['_ga', '_ga_ABC123', '_gid', '_gat']
const EXPIRED = 'Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/'

function installGtag() {
  window.dataLayer = []
  // The real gtag from google-tag.js: it pushes its arguments object.
  window.gtag = function () {
    // eslint-disable-next-line sonarjs/arguments-usage
    window.dataLayer.push(arguments) // NOSONAR
  }
}

function seedCookies(names) {
  for (const name of names) {
    document.cookie = `${name}=1; path=/`
  }
}

function cookieNames() {
  return document.cookie
    .split(';')
    .map((cookie) => cookie.split('=')[0].trim())
    .filter(Boolean)
}

function submitVia($button) {
  const event = new window.SubmitEvent('submit', {
    bubbles: true,
    cancelable: true,
    submitter: $button
  })
  $button.form.dispatchEvent(event)

  return event
}

describe('CookieBanner', () => {
  beforeAll(() => {
    document.body.classList.add('govuk-frontend-supported')
  })

  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
    document.cookie = 'cookies_policy=; max-age=0; path=/'
    for (const name of [...ANALYTICS_COOKIES, 'other', 'my_ga']) {
      document.cookie = `${name}=; max-age=0; path=/`
    }
    document.cookie = '_ga_PARENT=; max-age=0; path=/; domain=lis.test'
    delete window.gtag
    delete window.dataLayer
  })

  test('accepting sets the consent cookie and shows the confirmation', () => {
    // Arrange
    const { $question, $confirmation, $decision, $accept } = renderBanner()

    // Act
    const event = submitVia($accept)

    // Assert
    expect(event.defaultPrevented).toBe(true)
    expect(document.cookie).toContain(
      'cookies_policy=%7B%22essential%22%3Atrue%2C%22analytics%22%3Atrue%7D'
    )
    expect($question.hidden).toBe(true)
    expect($confirmation.hidden).toBe(false)
    expect($confirmation.getAttribute('tabindex')).toBe('-1')
    expect(document.activeElement).toBe($confirmation)
    expect($decision.textContent).toBe('accepted')
  })

  test('rejecting records analytics as refused', () => {
    // Arrange
    const { $decision, $reject } = renderBanner()

    // Act
    submitVia($reject)

    // Assert
    expect(document.cookie).toContain(
      'cookies_policy=%7B%22essential%22%3Atrue%2C%22analytics%22%3Afalse%7D'
    )
    expect($decision.textContent).toBe('rejected')
  })

  test('hide removes the banner', () => {
    // Arrange
    const { $root, $accept, $hide } = renderBanner()
    submitVia($accept)

    // Act
    $hide.click()

    // Assert
    expect($root.hidden).toBe(true)
  })

  test('a submit without a recognised choice is left to the browser', () => {
    // Arrange
    const { $question } = renderBanner()

    // Act
    const event = new window.SubmitEvent('submit', {
      bubbles: true,
      cancelable: true
    })
    $question.dispatchEvent(event)

    // Assert
    expect(event.defaultPrevented).toBe(false)
    expect(document.cookie).not.toContain('cookies_policy')
  })

  test('accepting pushes a granted consent update to the data layer', () => {
    // Arrange
    installGtag()
    const { $accept } = renderBanner()

    // Act
    submitVia($accept)

    // Assert
    expect(window.dataLayer).toHaveLength(1)
    expect(Object.prototype.toString.call(window.dataLayer[0])).toBe(
      '[object Arguments]'
    )
    expect(Array.from(window.dataLayer[0])).toEqual([
      'consent',
      'update',
      { analytics_storage: 'granted' }
    ])
  })

  test('rejecting pushes a denied consent update to the data layer', () => {
    // Arrange
    installGtag()
    const { $reject } = renderBanner()

    // Act
    submitVia($reject)

    // Assert
    expect(window.dataLayer).toHaveLength(1)
    expect(Array.from(window.dataLayer[0])).toEqual([
      'consent',
      'update',
      { analytics_storage: 'denied' }
    ])
  })

  test('a choice is still saved and confirmed when the page has no gtag', () => {
    // Arrange
    const { $confirmation, $decision, $accept } = renderBanner()

    // Act
    const submit = () => submitVia($accept)

    // Assert
    expect(submit).not.toThrow()
    expect(document.cookie).toContain(
      'cookies_policy=%7B%22essential%22%3Atrue%2C%22analytics%22%3Atrue%7D'
    )
    expect($confirmation.hidden).toBe(false)
    expect($decision.textContent).toBe('accepted')
    expect(window.dataLayer).toBeUndefined()
  })

  test('a submit without a recognised choice pushes nothing', () => {
    // Arrange
    installGtag()
    const { $question } = renderBanner()

    // Act
    $question.dispatchEvent(
      new window.SubmitEvent('submit', { bubbles: true, cancelable: true })
    )

    // Assert
    expect(window.dataLayer).toEqual([])
  })

  test('rejecting removes the Google Analytics cookies', () => {
    // Arrange
    seedCookies(ANALYTICS_COOKIES)
    document.cookie = '_ga_PARENT=1; path=/; domain=lis.test'
    const { $reject } = renderBanner()

    // Act
    submitVia($reject)

    // Assert
    const names = cookieNames()
    for (const name of [...ANALYTICS_COOKIES, '_ga_PARENT']) {
      expect(names).not.toContain(name)
    }
    expect(names).toContain('cookies_policy')
  })

  test('rejecting expires each Google Analytics cookie for the host and every parent domain', () => {
    // Arrange
    seedCookies(['_ga'])
    const setCookie = vi.spyOn(document, 'cookie', 'set')
    const { $reject } = renderBanner()

    // Act
    submitVia($reject)

    // Assert
    const writes = setCookie.mock.calls.map(([cookie]) => cookie)
    expect(writes).toEqual(
      expect.arrayContaining([
        `_ga=; ${EXPIRED}`,
        `_ga=; ${EXPIRED}; Domain=front-office.lis.test`,
        `_ga=; ${EXPIRED}; Domain=lis.test`
      ])
    )
  })

  test('rejecting leaves other cookies alone', () => {
    // Arrange
    seedCookies(['other', 'my_ga'])
    const { $reject } = renderBanner()

    // Act
    submitVia($reject)

    // Assert
    expect(cookieNames()).toEqual(expect.arrayContaining(['other', 'my_ga']))
  })

  test('accepting leaves the Google Analytics cookies in place', () => {
    // Arrange
    seedCookies(ANALYTICS_COOKIES)
    const { $accept } = renderBanner()

    // Act
    submitVia($accept)

    // Assert
    expect(cookieNames()).toEqual(expect.arrayContaining(ANALYTICS_COOKIES))
  })
})
