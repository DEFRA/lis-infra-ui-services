// Served as it is and loaded by the base layout as a classic script, ahead of
// Google Tag Manager, so it has no imports or exports. It stands in for the
// inline half of Google's snippet, which the content security policy would
// block. It is loaded on every page with a container id and states consent
// before anything else: denied by default, granted only when the server marks
// its script tag with data-analytics-consent="granted".
window.dataLayer = window.dataLayer || []
window.gtag = function gtag() {
  // Google only treats an arguments object as a gtag command; an array from
  // rest parameters is ignored.
  // eslint-disable-next-line sonarjs/arguments-usage
  window.dataLayer.push(arguments) // NOSONAR
}
window.gtag('consent', 'default', {
  analytics_storage: 'denied',
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied'
})
if (document.currentScript?.dataset.analyticsConsent === 'granted') {
  window.gtag('consent', 'update', { analytics_storage: 'granted' })
}
window.gtag('js', new Date())
