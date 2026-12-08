// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from 'vitest'

describe('google-tag.js', () => {
  afterEach(() => {
    delete window.dataLayer
    delete window.gtag
    delete document.currentScript
    vi.resetModules()
  })

  test('pushes the denied consent default first, then the js command, as arguments objects', async () => {
    // Arrange
    const $script = document.createElement('script')
    Object.defineProperty(document, 'currentScript', {
      configurable: true,
      value: $script
    })

    // Act
    await import('./google-tag.js')

    // Assert
    expect(window.dataLayer).toHaveLength(2)
    expect(Object.prototype.toString.call(window.dataLayer[0])).toBe(
      '[object Arguments]'
    )
    expect(Array.from(window.dataLayer[0])).toEqual([
      'consent',
      'default',
      {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied'
      }
    ])
    expect(Object.prototype.toString.call(window.dataLayer[1])).toBe(
      '[object Arguments]'
    )
    expect(window.dataLayer[1][0]).toBe('js')
    expect(window.dataLayer[1][1]).toBeInstanceOf(Date)
  })

  test('pushes a granted update between the default and js when the script tag is marked granted', async () => {
    // Arrange
    const $script = document.createElement('script')
    $script.dataset.analyticsConsent = 'granted'
    Object.defineProperty(document, 'currentScript', {
      configurable: true,
      value: $script
    })

    // Act
    await import('./google-tag.js')

    // Assert
    expect(window.dataLayer).toHaveLength(3)
    expect(Array.from(window.dataLayer[0]).slice(0, 2)).toEqual([
      'consent',
      'default'
    ])
    expect(Array.from(window.dataLayer[1])).toEqual([
      'consent',
      'update',
      { analytics_storage: 'granted' }
    ])
    expect(window.dataLayer[2][0]).toBe('js')
  })

  test.each([
    ['has no attribute', () => document.createElement('script')],
    [
      'has data-analytics-consent="denied"',
      () => {
        const $script = document.createElement('script')
        $script.dataset.analyticsConsent = 'denied'
        return $script
      }
    ],
    ['is missing, as there is no current script', () => null]
  ])('pushes no update when the script tag %s', async (_case, createScript) => {
    // Arrange
    Object.defineProperty(document, 'currentScript', {
      configurable: true,
      value: createScript()
    })

    // Act
    await import('./google-tag.js')

    // Assert
    const updates = window.dataLayer.filter(
      (entry) => entry[0] === 'consent' && entry[1] === 'update'
    )
    expect(updates).toHaveLength(0)
  })

  test('pushes the consent default exactly once', async () => {
    // Arrange
    const $script = document.createElement('script')
    $script.dataset.analyticsConsent = 'granted'
    Object.defineProperty(document, 'currentScript', {
      configurable: true,
      value: $script
    })

    // Act
    await import('./google-tag.js')

    // Assert
    const defaults = window.dataLayer.filter(
      (entry) => entry[0] === 'consent' && entry[1] === 'default'
    )
    expect(defaults).toHaveLength(1)
  })

  test('keeps entries already in the data layer', async () => {
    // Arrange
    window.dataLayer = [{ event: 'earlier' }]

    // Act
    await import('./google-tag.js')

    // Assert
    expect(window.dataLayer).toHaveLength(3)
    expect(window.dataLayer[0]).toEqual({ event: 'earlier' })
  })

  test('leaves gtag on the window for tags to send commands with', async () => {
    // Arrange
    await import('./google-tag.js')

    // Act
    window.gtag('event', 'example')

    // Assert
    expect(Array.from(window.dataLayer.at(-1))).toEqual(['event', 'example'])
  })
})
