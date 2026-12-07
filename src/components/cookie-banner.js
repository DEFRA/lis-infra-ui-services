import { Component } from 'govuk-frontend'

import { buildExpiredAnalyticsCookies } from '../cookies/analytics-cookies.js'
import {
  COOKIES_POLICY_COOKIE_NAME,
  createCookiesPolicy,
  serialiseCookiesPolicy
} from '../cookies/cookies-policy.js'
import { seconds } from '../duration.js'

/**
 * Progressive enhancement for the cookie banner: records the choice in the
 * consent cookie without a round trip, states it in the data layer on that
 * page, on a rejection removes the Google Analytics cookies as POST /cookies
 * does, and swaps the question for the confirmation. It does not load
 * gtm.js; that still starts on the next page. Without JavaScript the form
 * posts to the cookies page.
 */
export class CookieBanner extends Component {
  static moduleName = 'lis-cookie-banner'

  /**
   * @param {object} $root - the banner region
   */
  constructor($root) {
    super($root)

    this.$question = this.$root.querySelector('[data-cookie-banner-question]')
    this.$confirmation = this.$root.querySelector(
      '[data-cookie-banner-confirmation]'
    )
    this.$decision = this.$root.querySelector('[data-cookie-banner-decision]')

    this.$question?.addEventListener('submit', (event) => this.onSubmit(event))
    this.$root
      .querySelector('[data-cookie-banner-hide]')
      ?.addEventListener('click', () => this.hide())
  }

  /**
   * @param {object} event - the question form's submit event
   */
  onSubmit(event) {
    const analytics = event.submitter?.value

    if (analytics !== 'yes' && analytics !== 'no') {
      return
    }

    const accepted = analytics === 'yes'

    event.preventDefault()
    this.setCookiesPolicy(accepted)
    if (!accepted) {
      this.removeAnalyticsCookies()
    }
    this.updateConsent(accepted)
    this.confirm(accepted)
  }

  /**
   * @param {boolean} analytics
   */
  setCookiesPolicy(analytics) {
    const value = serialiseCookiesPolicy(createCookiesPolicy(analytics))

    document.cookie = `${COOKIES_POLICY_COOKIE_NAME}=${value}; path=/; max-age=${seconds.oneYear}; secure; samesite=lax`
  }

  /**
   * Goes through gtag, which pushes its arguments object: Tag Manager reads
   * only that as a consent command, not an array. If google-tag.js did not
   * load there is no gtag, and the choice is saved regardless.
   * @param {boolean} analytics
   */
  updateConsent(analytics) {
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        analytics_storage: analytics ? 'granted' : 'denied'
      })
    }
  }

  /**
   * Expires the Google Analytics cookies this page can see.
   */
  removeAnalyticsCookies() {
    const names = document.cookie
      .split(';')
      .map((cookie) => cookie.split('=')[0].trim())

    for (const expired of buildExpiredAnalyticsCookies(
      names,
      window.location.hostname
    )) {
      document.cookie = expired
    }
  }

  /**
   * @param {boolean} analytics
   */
  confirm(analytics) {
    if (this.$decision) {
      this.$decision.textContent = analytics ? 'accepted' : 'rejected'
    }
    this.$question?.setAttribute('hidden', '')
    if (this.$confirmation) {
      this.$confirmation.removeAttribute('hidden')
      // A div is not focusable until it has a tabindex; -1 keeps it out of
      // the tab order, matching GOV.UK's own component.
      this.$confirmation.setAttribute('tabindex', '-1')
      this.$confirmation.focus()
    }
  }

  /**
   * Removes the banner once the confirmation has been read.
   */
  hide() {
    this.$root.setAttribute('hidden', '')
  }
}
