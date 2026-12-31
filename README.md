# lis-infra-ui-services

Part of the Livestock Information Service (LIS), which lets livestock keepers, owners, agents and
delegates record and manage their animals.

`@defra/lis-infra-ui-services` is a shared npm package with the UI building blocks that LIS hubs and
spokes share: the page layout, shared error pages, scheduled maintenance, Nunjucks setup, GOV.UK
Frontend scripts and styles, static files, security headers and session cache.

The templates follow the [GOV.UK Design System](https://design-system.service.gov.uk/).

Used by:

- hubs: [lis-hubs-front-office](https://github.com/DEFRA/lis-hubs-front-office), [lis-hubs-back-office](https://github.com/DEFRA/lis-hubs-back-office)
- spokes: [lis-apps-cattle-home](https://github.com/DEFRA/lis-apps-cattle-home), [lis-apps-cattle-register](https://github.com/DEFRA/lis-apps-cattle-register), [lis-apps-cattle-move](https://github.com/DEFRA/lis-apps-cattle-move), [lis-apps-cattle-death](https://github.com/DEFRA/lis-apps-cattle-death)

## Installation

```bash
npm install @defra/lis-infra-ui-services \
  @defra/lis-hubs-infra-access @defra/lis-hubs-infra-core @defra/lis-hubs-infra-registry govuk-frontend
```

These are peer dependencies, so the consuming app must install them too:

- `@defra/lis-hubs-infra-access` `>=0.29.0 <1.0.0`
- `@defra/lis-hubs-infra-core` `>=0.4.0 <1.0.0`
- `@defra/lis-hubs-infra-registry` `>=0.6.0 <1.0.0`
- `govuk-frontend` `>=6.5.0 <7.0.0`

## Usage

Import from the subpath you need, for example `@defra/lis-infra-ui-services/errors`. The package
has no config of its own. Each function takes the values it needs from the consuming app's
[convict](https://github.com/mozilla/node-convict) `config`.

### Nunjucks

`createNunjucksConfig` returns a registration for `@hapi/vision`. It sets up Nunjucks with the
GOV.UK Frontend templates, this package's layout (`layouts/base.njk`) and components, and the shared
error pages. It also adds the filters and globals, and a view context with `assetPath`,
`serviceName`, `getAssetPath`, `isSignedIn`, `hasPermission` and `errorPages`.

```js
import { createNunjucksConfig } from '@defra/lis-infra-ui-services/nunjucks/plugin'

const nunjucksConfig = createNunjucksConfig({
  config, // reads root, assetPath, serviceName, isProduction, nunjucks.watch, nunjucks.noCache
  logger,
  moduleId: 'cattle-home', // spokes only
  gtmId: config.get('gtmId') // hubs only, see Google Tag Manager
})

await server.register(nunjucksConfig)
```

The template components are `appHeading`, `appAutocomplete`, `lisCookieBanner`, `lisDatePicker`, `lisSubNavigation`, plus the search form,
sortable paginated table and date templates. `createNunjucksContextBuilder` (also exported from
`/nunjucks-context`) builds just the view context. The filters `formatAge`, `formatDate`,
`formatEarTag`, `formatCurrency` and `queryString` are also exported from `/nunjucks/filters`, and the
individual `/nunjucks/format-currency`, `/nunjucks/format-date` and `/nunjucks/query-string`
subpaths. `/nunjucks/globals` exports `PERMISSIONS` and `govukRebrand` (always `true`, which turns
on the GOV.UK rebrand in templates).

### Asset path

A hub serves its built CSS and JavaScript at its configured `assetPath`. A spoke serves its own at
its `assets` mount from `@defra/lis-hubs-infra-registry` (`/assets/cattle-home`), which the hub
proxies to it unchanged, so the same URL works through a hub or directly.
`createAssetPathHelpers` resolves that root once; `getAssetPaths` feeds the static files plugin and
the Nunjucks context derives the same root itself from `moduleId`.

```js
import { createAssetPathHelpers } from '@defra/lis-infra-ui-services/asset-path'

const { getAssetPaths } = createAssetPathHelpers({
  moduleId: 'cattle-home', // leave out in a hub
  assetPath: config.get('assetPath')
})
```

The standalone `getAssetRoot` is exported too.

### Static files

```js
import { createStaticFilesPlugin } from '@defra/lis-infra-ui-services/static-files'
import { statusCodes } from '@defra/lis-infra-ui-services/status-codes'

const serveStaticFiles = createStaticFilesPlugin({
  assetPaths: getAssetPaths(),
  staticCacheTimeout: config.get('staticCacheTimeout'),
  noContentStatusCode: statusCodes.noContent
})
```

It serves `/favicon.ico`, the files under each asset path and, at `google-tag.js` under each asset
path, this package's own script for [Google Tag Manager](#google-tag-manager). `/status-codes` exports `statusCodes`.
`/duration` exports the `milliseconds` and `seconds` lookups and `unixEpoch()`.

### Config formats

`/config-formats` exports convict formats for settings the hubs and spokes share. Register each with `convict.addFormat()`; a bad value fails `config.validate()` with the setting named.

- `positiveInteger` (`'positive-integer'`): a whole number of at least 1, for timeouts, TTLs and circuit breaker thresholds, where 0 is a misconfiguration rather than "off". Values from environment variables are coerced from strings.
- `duration({ max })` (`'duration'`, or `'duration-max-P7D'` when `max` is given): a length of time read as milliseconds. An environment variable may give an ISO 8601 duration of days, hours, minutes and seconds (`PT4H`, `P7D`, `P1DT12H`) or a whole number of milliseconds; both are coerced to milliseconds (the schema `default` must be a number). `max` is itself an ISO 8601 duration and rejects anything longer, for `SESSION_CACHE_TTL` where CDP requires sessions to expire within 7 days.
- `cdpEnvironment` (`'cdp-environment'`): one of the CDP environments the platform injects as `ENVIRONMENT` (`infra-dev`, `management`, `dev`, `test`, `ext-test`, `perf-test`, `prod`), or `local` or `docker_compose` outside CDP. One list for every service, so a new environment is added here rather than in each repository's own enum; `ENVIRONMENTS` exports the list.
- `secret` (`'secret'`): a signing or encryption secret of at least 32 characters with no default, for `HUB_JWT_SECRET` and `SESSION_COOKIE_PASSWORD`. The setting must also be marked `sensitive: true`, or convict appends the value to the validation error.

```js
import convict from 'convict'
import {
  cdpEnvironment,
  duration,
  positiveInteger,
  secret
} from '@defra/lis-infra-ui-services/config-formats'
import { milliseconds } from '@defra/lis-infra-ui-services/duration'

const sessionTtl = duration({ max: 'P7D' })
convict.addFormat(cdpEnvironment)
convict.addFormat(positiveInteger)
convict.addFormat(sessionTtl)
convict.addFormat(secret)

environment: {
  format: 'cdp-environment',
  default: 'local',
  env: 'ENVIRONMENT'
},
sessionCacheTtl: {
  format: sessionTtl.name,
  default: milliseconds.fourHours,
  env: 'SESSION_CACHE_TTL'
},

timeout: {
  format: 'positive-integer',
  default: 5000,
  env: 'CATTLE_HOME_API_TIMEOUT'
},
hubJwtSecret: {
  format: 'secret',
  default: null,
  env: 'HUB_JWT_SECRET',
  sensitive: true
}
```

### Security headers

`securityHeaders` is a hapi plugin for hubs. It adds HSTS, `x-content-type-options`,
`referrer-policy` and `permissions-policy` headers to every response a hub sends, including error
responses. Register it after `catchAll`, so its `onPreResponse` runs last. Spokes do not register
it: their pages reach the browser through a hub.

```js
import { securityHeaders } from '@defra/lis-infra-ui-services/security-headers'

await server.register(securityHeaders)
```

### Content security policy

`contentSecurityPolicy` is the [Blankie](https://github.com/nlf/blankie) registration for hubs and
spokes to share, so they all send the same policy. It allows scripts, styles and images from the service
itself, GOV.UK Frontend's inline script by its hash, and the Google hosts that
[Google Tag Manager](#google-tag-manager) and Google Analytics need. It allows no inline styles and
no other inline scripts. Register `@hapi/scooter` before it.

```js
import Scooter from '@hapi/scooter'
import { contentSecurityPolicy } from '@defra/lis-infra-ui-services/content-security-policy'

await server.register([Scooter, contentSecurityPolicy])
```

A page gets the policy of the app that rendered it: a spoke's pages get the spoke's, not the hub's.

### Session cache

`getCacheEngine` picks Redis or in-memory Catbox. `createSessionCachePluginForConfig` registers
[yar](https://hapi.dev/module/yar/) from the `session` config (`cache.name`, `cache.ttl`,
`cookie.password`, `cookie.ttl`). Session cookies are always `Secure`, and `maxCookieSize` is `0` so session data always lives in the server cache, never the cookie, because the session carries the hub JWT. Both engines cap the ttl of
every write at `MAX_CACHE_TTL` (7 days), so no cache policy can keep session data longer than
CDP allows.

```js
import { getCacheEngine } from '@defra/lis-infra-ui-services/session-cache/cache-engine'
import { createSessionCachePluginForConfig } from '@defra/lis-infra-ui-services/session-cache'

const server = hapi.server({
  cache: [
    {
      name: config.get('session.cache.name'),
      engine: getCacheEngine({
        engine: config.get('session.cache.engine'), // 'redis' or anything else for memory
        config, // reads redis when the engine is 'redis'
        logger
      })
    }
  ]
})

await server.register(createSessionCachePluginForConfig(config))
```

`/redis-client` exports `buildRedisClient`, which `getCacheEngine` uses. It takes the `redis` config
(`host`, `port`, `keyPrefix`, `username`, `password`, `useTLS`, `useSingleInstanceCache`).

### Outbound proxy

`setupProxy` sends `fetch` and other HTTP clients through the proxy when `proxyUrl` is set. It does
nothing when it is empty.

```js
import { setupProxy } from '@defra/lis-infra-ui-services/proxy/setup-proxy'

setupProxy({ proxyUrl: config.get('httpProxy'), logger })
```

### Referrer link

`createReferrerLink` remembers where a user came from, so a page reached from a list can link back to
that list with its query. Use `getSameHostReferrerPath` to read the referrer.

```js
import { createReferrerLink } from '@defra/lis-infra-ui-services/referrer-link'

const referrerLink = createReferrerLink(server, {
  cacheName: 'session',
  allow: (path) => path.startsWith('/cphs'),
  fallbackHref: '/cphs'
})

const back = await referrerLink.resolve(request) // { id, href } or null
const href = referrerLink.link('/cphs/12/34/5678', back?.id ?? null)
```

### Microsite paths

The main entry point (`@defra/lis-infra-ui-services`) exports `buildMicrositePath(taxonomy, species)`, which returns `/<species>/<taxonomy>`.

### Error pages

`catchAll` from `@defra/lis-infra-ui-services/errors`, registered as an `onPreResponse` extension, renders one of five shared pages from `src/nunjucks/routes/error/` by status code:

| Status        | Page                                                                                 |
| ------------- | ------------------------------------------------------------------------------------ |
| 404           | `page-not-found`                                                                     |
| 401, 403      | `not-authorised`                                                                     |
| anything else | `currently-unavailable` if the route declares a context, else `problem-with-service` |

`page-not-found` is the same in every hub and spoke: "Sorry, we could not find the page you were looking for.", links to Home page and Get started (both `/`, the hub's home) and GOV.UK, and a "contact our support team" link to the contact page below.

A 503 from a dependency (a service token that cannot be issued, an open circuit) is a problem with the service, not maintenance. The `service-unavailable` page is only rendered by the maintenance plugin below, while maintenance is switched on.

5xx responses are logged at `error`, and 4xx responses other than 401, 403 and 404 at `warn`, each with the error object and the ECS fields `http.request.method`, `url.path` and `http.response.status_code`. Boom messages are logged, so application code must not put user-supplied text in them.

```js
import { catchAll } from '@defra/lis-infra-ui-services/errors'

server.ext('onPreResponse', catchAll)
```

A route declares what it shows with `withErrorContext(context, routes)`, which returns copies of the routes with the context set; a server failure (5xx) on one of them then renders `currently-unavailable` ("Holding details are currently unavailable. Refresh the page in your browser or try again later.") with the original status code. The context is a plural noun phrase, since the sentence is fixed as "<context> are currently unavailable." ("Holding details", "Birth registrations"), or a function of the request that returns one. A route with no context, or whose function returns an empty string or throws, gets the `problem-with-service` page. Every 4xx ignores the context: 401, 403 and 404 have their own pages and any other 4xx gets `problem-with-service`.

```js
import { withErrorContext } from '@defra/lis-infra-ui-services/errors'

server.route(withErrorContext('Holding details', holdingRoutes))
```

hapi answers a path that matches no route from its built-in not-found route, which neither parses cookies nor runs auth, so the page would show the cookie banner and a signed-out header to a signed-in user who has accepted cookies. Register `createNotFoundRoute` so those paths go through the normal request lifecycle. It uses the server's default auth unless given `auth`; a hub passes `{ mode: 'try' }`, so a signed-out visitor sees the page rather than being sent to sign in. A request the default auth refuses gets that answer rather than a 404, as on any other route. The route opts out of the CSRF plugin and leaves the body unread, so an unrouted `POST` is a 404 too.

```js
import { createNotFoundRoute } from '@defra/lis-infra-ui-services/errors'

// A spoke
server.route(createNotFoundRoute())

// A hub
server.route(createNotFoundRoute({ auth: { mode: 'try' } }))
```

The contact link on these pages comes from the `errorPages` option of `createNunjucksConfig` (or `createNunjucksContextBuilder`), exposed to templates as `errorPages`. The key is optional:

```js
createNunjucksConfig({
  config,
  logger,
  errorPages: {
    contactHref:
      'https://www.gov.uk/government/organisations/british-cattle-movement-service' // default
  }
})
```

### Copy

An app's or hub's prose is held in one language file, `src/server/copy/en.js`: one flat object, keyed by readable dotted keys, with no imports and no functions. This package's own is [src/copy/en.js](./src/copy/en.js).

```js
export const en = {
  'cattle.death.title.deathsReported': 'Deaths reported for {cph}',
  'cattle.death.body.total':
    '{count, plural, one {{count} death reported} other {{count} deaths reported}}',
  'cattle.death.body.noMatches': {
    html: '<strong>No holdings</strong> match ‘{search}’'
  },
  'cattle.death.label.dateOfDeath': 'Date of death',
  'cattle.death.error.dateOfDeath.required': 'Enter the date of death',
  'cattle.death.error.dateOfDeath.beforeBirth':
    'Date of death must be on or after {dateOfBirth}'
}
```

A key is `<prefix>.<kind>.<field>` or `<prefix>.<kind>.<field>.<scenario>`, each part a camelCase word:

- The prefix is `<species>.<taxonomy>` in a spoke, such as `cattle.death`, `frontOffice` or `backOffice` in a hub, and `shared` in this package.
- The field is the form field, or the page's name for text that belongs to a page. There is no part for the page: where two pages word one field differently, the field or scenario says which.
- The kind is one of `COPY_KINDS`:

| Kind           | Used for                                                                                                   |
| -------------- | ---------------------------------------------------------------------------------------------------------- |
| `title`        | the page title, and its `h1` when the words are the same                                                   |
| `heading`      | an `h1` that differs from the title, an `h2` or `h3`, a caption above an `h1`, and the error summary title |
| `label`        | a field's label or legend                                                                                  |
| `hint`         | a field's hint                                                                                             |
| `error`        | an error message, with the validation code as the scenario                                                 |
| `body`         | paragraphs, list items and result counts                                                                   |
| `inset`        | inset text                                                                                                 |
| `warning`      | warning text                                                                                               |
| `panel`        | the body of a confirmation panel                                                                           |
| `notification` | a notification banner, or the cookie banner's confirmation                                                 |

Only prose goes in the file. These stay inline, in the template or view model:

- button and link text
- table headers and captions, and summary list keys
- tags and status words, and stand-ins for a missing value, such as "Not supplied"
- visually hidden text and `aria-label`s
- radio and select options
- the names that fill "{context} are currently unavailable"
- ages, and times such as "midnight"
- the cells of the cookie tables

How an entry is written:

- A string is plain text, which Nunjucks escapes as usual. Only an entry of the form `{ html: '...' }` may hold markup: it comes back marked safe, with every value put into it escaped. Keep `href`s out of the file and pass them in as values.
- Strings are [ICU MessageFormat](https://unicode-org.github.io/icu/userguide/format_parse/messages/), limited to `{name}` placeholders and `plural`. In a plural write `{count}`, not `#`. Format dates and numbers before passing them. Apostrophes of both kinds print as typed.

`createCopy` merges the app's file with this package's and returns the lookup. It throws, so the app does not start, if a key is malformed or in both files, or an entry is not valid.

```js
// src/server/copy/index.js
import { createCopy } from '@defra/lis-infra-ui-services/copy'
import { en } from './en.js'

export const copy = createCopy(en)
```

Pass it to `createNunjucksConfig({ config, logger, copy })` to make it a global in every template. An app that leaves it out gets this package's own copy only, which is what the shared templates need.

```njk
<h1 class="govuk-heading-l">{{ copy('cattle.death.title.deathsReported', { cph: cph }) }}</h1>
<p class="govuk-body">{{ copy('cattle.death.body.total', { count: total }) }}</p>
```

For a page's validation errors, `errorMessages(copy, prefix, errors, { fields, values })` takes a list of `{ field, code }` and returns the `errorList` for the error summary and the `fieldErrors` for the inputs. The prefix is the key up to and including the kind; the field and code make the rest. With no errors both are empty. If a field has two errors, both are listed and the later one is its field error.

```js
import { errorMessages } from '@defra/lis-infra-ui-services/copy'
import { copy } from '../copy/index.js'

const { errorList, fieldErrors } = errorMessages(copy, 'cattle.death.error', [
  { field: 'dateOfDeath', code: 'required' }
])
// errorList: [{ text: 'Enter the date of death', href: '#dateOfDeath' }]
// fieldErrors: { dateOfDeath: { text: 'Enter the date of death' } }
```

Both options can be left out:

- `fields` gives the key's field for a form field whose key names it differently, for example `{ earTag: 'registeredEarTag' }`. The `href` and `fieldErrors` keep the form field's name.
- `values` gives the placeholder values: an object, or a function that takes the error and returns one.

`errorText(copy, prefix, error, { fields, values })` gives the words for a single error.

The lookup throws on a key that is in no language file, and on a placeholder with no value. In a handler that gives the problem with the service page, but a template renders after `onPreResponse`, so there the user gets hapi's bare JSON 500. Every repo with a language file must therefore have this test, `src/server/copy/copy-keys.test.js`, which fails on a missing, unused or malformed key:

```js
import path from 'node:path'

import { checkCopyKeys } from '@defra/lis-infra-ui-services/copy/check'
import { en } from './en.js'

describe('copy keys', () => {
  test('every key used is in a language file, and every entry is used', () => {
    // Act
    const problems = checkCopyKeys({
      sourceDir: path.resolve(import.meta.dirname, '../..'),
      languageFilePath: path.resolve(import.meta.dirname, 'en.js'),
      entries: en,
      prefix: 'cattle.death'
    })

    // Assert
    expect(problems).toEqual([])
  })
})
```

Write keys as whole quoted strings, so the check can find them. The one exception is the prefix given to `errorMessages` and `errorText`: a quoted `'cattle.death.error'` counts as a use of every entry under it, so each validation code still needs its own view model test.

The copy in the browser scripts (the date picker and the cookie banner) stays in the scripts. Do not import `/copy` into client JavaScript: it would put the whole language file in the bundle.

### Layout scripts

`layoutComponents` from `@defra/lis-infra-ui-services/components/layout` is the list of GOV.UK Frontend components the layout template renders: Service navigation and Skip link.

`errorPageComponents` from `@defra/lis-infra-ui-services/components/error-pages` is the list the shared error pages render (Button, for the not-authorised sign-in button). Every app that serves the shared error pages must add it.

Start each with `createAll`, alongside any page-level components (see the full example under [Scrollable pane](#scrollable-pane)).

Wrap the combined list in a `Set`, so a component that appears in more than one list (or that the app also lists itself) is only initialised once: govuk's base class logs an InitError on double init.

#### Scrollable pane

The `lisScrollablePane` template component wraps content that can be wider than the screen, usually a table, in a pane that scrolls sideways on its own rather than making the whole page scroll. Its arguments follow the [MoJ Frontend scrollable pane](https://design-patterns.service.justice.gov.uk/components/scrollable-pane) (MIT licence, see [LICENCE-moj-frontend.txt](./LICENCE-moj-frontend.txt)):

- `label`: the pane's accessible name (`aria-label`)
- `labelledBy`: the id of the element that names the pane (`aria-labelledby`), ignored when `label` is given
- `classes` and `attributes`: added to the pane
- `html`: the content, when not used with `{% call %}`

Give it a `label` or `labelledBy`: only then is it a focusable `region`, so keyboard users can reach it to scroll it. The sortable paginated table already renders its table inside one, labelled "<caption> table".

```njk
{% from "govuk/components/table/macro.njk" import govukTable %}
{% from "scrollable-pane/macro.njk" import lisScrollablePane %}

{% call lisScrollablePane({ label: "Animals on this holding" }) %}
  {{ govukTable({ head: head, rows: rows }) }}
{% endcall %}
```

Import its styles from `components/scrollable-pane.scss` (`components/sortable-paginated-table.scss` includes them), and start `ScrollablePane` from `@defra/lis-infra-ui-services/components/scrollable-pane`. It drops the tab stop (and the region role and label) from a pane whose content fits, and restores them when the content overflows, re-checking whenever the pane or its content changes size. Without JavaScript the pane stays focusable. `ScrollableTable` from `components/scrollable-table` is a deprecated alias of `ScrollablePane`.

```js
import { createAll, Tabs } from 'govuk-frontend'
import { errorPageComponents } from '@defra/lis-infra-ui-services/components/error-pages'
import { layoutComponents } from '@defra/lis-infra-ui-services/components/layout'
import { ScrollablePane } from '@defra/lis-infra-ui-services/components/scrollable-pane'

for (const component of new Set([
  ...layoutComponents,
  ...errorPageComponents,
  ScrollablePane,
  Tabs
])) {
  createAll(component)
}
```

#### Autocomplete

For the `appAutocomplete` template component, start the script with `initAllAutocompletes`. It enhances each input with [accessible-autocomplete](https://github.com/alphagov/accessible-autocomplete).

```js
import { initAllAutocompletes } from '@defra/lis-infra-ui-services/components/autocomplete'

initAllAutocompletes()
```

#### Date picker

The `lisDatePicker` template component adds a calendar dialog to a GOV.UK text input, adapted from the [MoJ Frontend date picker](https://design-patterns.service.justice.gov.uk/components/date-picker) (MIT licence, see [LICENCE-moj-frontend.txt](./LICENCE-moj-frontend.txt)). It takes the same `id`, `name`, `value`, `label`, `hint`, `errorMessage`, `formGroup`, `classes` and `attributes` as `govukInput`, plus `minDate` and `maxDate` (`d/m/yyyy`), `excludedDates`, `excludedDays` (day names separated by spaces), `leadingZeros` (picked dates are `27/3/2026` by default, `27/03/2026` when `true`) and `weekStartDay` (`monday` or `sunday`, default `monday`).

`excludedDates` takes dates and ranges separated by spaces, for example `"1/6/2026 10/6/2026-12/6/2026"`. A hyphen always marks a range, so dates there must use `/` (or `.` or `,`) between their parts, never `-`. Anything that is not a real date, such as `31/4/2026` or `1-6-2026`, is ignored.

```njk
{% from "date-picker/macro.njk" import lisDatePicker %}

{{ lisDatePicker({
  id: "movement-date",
  name: "movementDate",
  label: { text: "Date of movement" },
  hint: { text: "For example, 27/3/2026" },
  maxDate: "5/11/2026"
}) }}
```

Start `DatePicker` from `@defra/lis-infra-ui-services/components/date-picker` with `createAll`, alongside the other components. Without JavaScript the plain text input remains.

```js
import { createAll } from 'govuk-frontend'
import { DatePicker } from '@defra/lis-infra-ui-services/components/date-picker'

createAll(DatePicker)
```

#### Form

The `lisForm` template component renders a `novalidate` form with the CSRF token in a hidden `_csrf` field (see [CSRF protection](#csrf-protection)) around the caller's body. It takes `action` (left out when not given, so the form posts to the page itself), `method` (default `post`), `classes` and `attributes`. Import it `with context` so it reads `csrfToken` from the page, or pass `csrfToken` yourself. A `GET` form gets no token field, which would otherwise end up in the URL. A `POST` form with no token gets no field either, so its submission is refused with a 403: that usually means the macro was imported without `with context`, or the CSRF plugin is not registered on the server.

```njk
{% from "form/macro.njk" import lisForm with context %}

{% call lisForm({ action: "/holdings/12/345/6789/edit", classes: "lis-edit-form" }) %}
  {{ govukInput({ id: "nickname", name: "nickname", label: { text: "Nickname" } }) }}
  {{ govukButton({ text: "Save" }) }}
{% endcall %}
```

### Styles

Import the Sass files you need from your app's stylesheet: `components/autocomplete.scss`,
`components/date-picker.scss`, `components/scrollable-pane.scss`, `components/search-form.scss`,
`components/service-navigation.scss`, `components/sortable-paginated-table.scss` (which includes the
scrollable pane's) and `components/sub-navigation.scss`.

```scss
@use 'pkg:@defra/lis-infra-ui-services/components/service-navigation.scss';
```

### Scheduled maintenance

Each hub switches maintenance on with its own config value, `maintenance.enabled` (`MAINTENANCE_ENABLED`). `enabled` is required and must be a boolean; `createMaintenancePlugin()` throws a `TypeError` at start-up without it, so a hub that still passes only `availableFrom` fails to start rather than never entering maintenance.

The maintenance page is rendered with `gtmId` off, so it loads no analytics and shows no cookie banner: the banner's form could not be saved while every request answers 503.

`maintenance.availableFrom` (`MAINTENANCE_AVAILABLE_FROM`) is optional: the UK local date-time the service is back, in ISO 8601 form without an offset, e.g. `2026-11-19T09:00` or `2026-11-19T09:00:00`. Values with a `Z` or `+hh:mm` offset, and dates without a time, throw at start-up, whether or not maintenance is on, so a bad value is found before the switch is turned on. On its own it does nothing.

```js
// config.js
maintenance: {
  enabled: {
    doc: 'Answers every page with the service unavailable page while true',
    format: Boolean,
    default: false,
    env: 'MAINTENANCE_ENABLED'
  },
  availableFrom: {
    doc: 'UK local date-time the service is back from, without an offset; optional, shown on the maintenance page',
    format: String,
    default: '',
    env: 'MAINTENANCE_AVAILABLE_FROM'
  }
}

// server.js, after @hapi/vision is registered
import { createMaintenancePlugin } from '@defra/lis-infra-ui-services/maintenance'

await server.register(
  createMaintenancePlugin({
    enabled: config.get('maintenance.enabled'),
    availableFrom: config.get('maintenance.availableFrom'),
    healthPath: '/health', // default
    assetPath: config.get('assetPath') // default '/public'
  })
)
```

While `enabled` is true, every request except the health check and assets under `assetPath` gets the service unavailable page with a 503. It is answered in `onRequest`, before the session or sign-in is read, so the header shows no Sign out. With `availableFrom` the page shows the time as "9am on Thursday 19 November 2026" and carries it in a `Retry-After` header; without it the page says "You will be able to use the service later." and there is no `Retry-After`. Maintenance does not lift by itself when the time passes: it stays on until `enabled` is false.

### Cookies

When the hub has a Google Tag Manager container id, the base layout shows the GOV.UK cookie banner until the visitor has made a choice; without one there are no analytics to ask about and no banner. Its footer always links to a cookies page at `/cookies`. The choice is kept for a year in a `cookies_policy` cookie (URL-encoded JSON, readable by client-side scripts so analytics can check it before loading), set by the banner's JavaScript or, without JavaScript, by posting the banner's form to `/cookies`. Each hub registers the page with the essential cookies it sets, which the page lists:

```js
// server.js, after @hapi/vision is registered
import { createCookiesPlugin } from '@defra/lis-infra-ui-services/cookies'

await server.register(
  createCookiesPlugin({
    essentialCookies: [
      {
        name: config.get('session.cache.name'),
        purpose: 'Keeps you signed in as you move between pages',
        expires: 'After 4 hours, or when you sign out'
      }
    ]
  })
)
```

`GET /cookies` shows the page, with a form to change the choice. `POST /cookies` records a choice (`analytics=yes|no`), ignoring any post that is not same-origin (it opts out of the CSRF plugin, as a signed-out visitor has no token), and redirects to the page with a confirmation and a link back to the same-host page the visitor came from. The `CookieBanner` component is part of `layoutComponents` (see [Layout scripts](#layout-scripts)), so a hub that already initialises those needs no further client-side change. `getCookiesPolicy(request)` from `@defra/lis-infra-ui-services/cookies/cookies-policy` reads the recorded choice server-side.

The page's analytics section, with the list of Google Analytics cookies and the form to change the choice, only shows when the hub has a Google Tag Manager container id; the list is kept by hand in `cookies/index.njk`.

Refusing analytics at `POST /cookies` also removes the Google Analytics cookies the browser sent (`_ga`, `_ga_<id>`, `_gid`, `_gat`). The banner does the same in the browser when the choice is made with JavaScript. Google chooses the domain it sets them for, so each is expired for the host and for every parent domain.

### Google Tag Manager

On every page where the hub has a container id, the base layout loads this package's own `google-tag.js`, which sets up `window.dataLayer` and states consent with Google Consent Mode: `gtag('consent', 'default', ...)` with `analytics_storage`, `ad_storage`, `ad_user_data` and `ad_personalization` all `denied`, followed by `gtag('consent', 'update', { analytics_storage: 'granted' })` when analytics cookies have been accepted. The layout tells the script so with `data-analytics-consent="granted"` on its script tag; the script does not read the consent cookie. Google's own `gtm.js` is loaded only once analytics cookies are accepted, so nothing is requested from Google before then. A choice made on the banner with JavaScript is pushed as a consent update on that page, and a rejection there also removes the Google Analytics cookies; `gtm.js` loads from the next page.

A hub passes its container id as `gtmId` to `createNunjucksConfig` (or `createNunjucksContextBuilder`) and to `createProxyPlugin` from `@defra/lis-hubs-infra-core`, which sends it to spokes in the `x-lis-gtm-id` header. A spoke passes nothing: its pages use the id of the hub they were reached through, so each hub can report to its own container. An id that is missing, or is not of the form `GTM-XXXXXXX`, turns analytics off.

The scripts come first in the `head`: `google-tag.js`, served by `createStaticFilesPlugin` from this package, then, after acceptance, Google's `gtm.js`. The first stands in for the inline half of Google's snippet, which the [content security policy](#content-security-policy) would block. It does not push the snippet's `gtm.start` entry.

### CSRF protection

`csrfPlugin` from `@defra/lis-infra-ui-services/csrf` refuses, with a 403 and a warning log naming the failed check, every request other than `GET`, `HEAD` and `OPTIONS` that is not same-origin or does not carry the token. Register it after authentication and, on a hub, after the session:

```js
import { csrfPlugin } from '@defra/lis-infra-ui-services/csrf'

// hub: the token lives in the yar session, issued once the user is signed in
await server.register({
  plugin: csrfPlugin,
  options: { tokenSource: 'session' }
})

// spoke: the token comes from the hub in the x-lis-csrf-token header (CSRF_TOKEN_HEADER)
await server.register({
  plugin: csrfPlugin,
  options: { tokenSource: 'header' }
})
```

- **Origin check**: `Sec-Fetch-Site` must be `same-origin` (`same-site`, `cross-site` and `none` fail, as other tenants share the platform domain). Without it, the `Origin` host must match the host the browser addressed (`x-forwarded-host`, then `host`); the scheme is not compared, as TLS ends before the hub and spoke. A request with neither fails. `isSameOriginRequest(request)` exposes the check.
- **Token check**: the `_csrf` field (`CSRF_FIELD_NAME`) of a parsed form or JSON body must match the request's token, compared in constant time. A streamed or raw body fails. The field is removed from `request.payload` before route validation, so schemas need not allow it.
- The token is published at `request.plugins['lis-csrf'].token` and given to every view as `csrfToken`. `clearCsrfToken(request)` drops it from the session, so the next signed-in request gets a new one.

**Known limitation:** browsers that send neither `Sec-Fetch-Site` nor `Origin` on a same-origin form `POST` (Internet Explorer 11, Firefox before 70) are refused with a 403.

**Stricter `isSameSiteRequest`:** `isSameSiteRequest` from `@defra/lis-infra-ui-services/cookies` is kept for existing callers but deprecated, and now behaves as `isSameOriginRequest`: a `same-site` request, or one with neither `Sec-Fetch-Site` nor `Origin`, which it used to accept, is now refused.

A route opts out through `options.plugins['lis-csrf']`: `false` or `{ enabled: false }` skips every check; `{ token: false }` keeps only the origin check, for a proxied (streamed) body or a form a signed-out visitor submits.

A route can answer a failed check itself with `options.plugins['lis-csrf'] = { failAction: (request, h) => h.redirect('/') }`: the warning is still logged, then the plugin takes over with what `failAction` returns (a response or an error) in place of the 403. Returning `h.continue` still gets a 403, so a failed request never reaches the handler. Hub sign-out uses it to send an expired or forged sign-out home.

The token is kept in the hub session under `lis-csrf-token` (`CSRF_SESSION_KEY`), which `@defra/lis-hubs-infra-access` clears at sign-in. A hub proxy sends it to spokes in `x-lis-csrf-token` and leaves the token check to the spoke.

The base layout's header Sign out and the `error/not-authorised` view's Sign out (given a `signOutHref`) are links to `/signout`. A hub answers that `GET` with the `auth/sign-out` view, which asks the user to confirm: an `Are you sure you want to sign out?` heading, a `Sign out` button in a form posting the token to `signOutHref`, and a `Cancel` link to `/`. Pass `pageTitle` and `signOutHref`; render it only when there is a `csrfToken`.

### Journeys

`createJourney` from `@defra/lis-infra-ui-services/journey` turns the ordered steps of a multi-page form into the questions its pages ask: is this answer valid, which page comes next, and does the record belong on this page yet. It reads and saves nothing: each question takes the record, its answers so far as one flat object, and answers from it.

A step is a page and the Joi schema over the answers that page owns. Each rule's message is the code of its error, for the page to word:

```js
import Joi from 'joi'
import { createJourney } from '@defra/lis-infra-ui-services/journey'

/** @import { Step } from '@defra/lis-infra-ui-services/journey' */

/**
 * @typedef {object} Options
 * @property {string[]} damEarTags
 */

/** @type {Step<DraftAnimal, Options>[]} */
const steps = [
  {
    page: 'dam-details',
    schema: Joi.object({
      damType: Joi.valid('genetic', 'surrogate')
        .required()
        .messages({ 'any.required': 'DAM_TYPE_REQUIRED' })
    }),
    clearsOnChange: ['geneticDamEarTagNumber']
  },
  {
    page: 'genetic-dam',
    schema: geneticDamSchema,
    appliesTo: (animal) => animal.damType === 'genetic',
    context: ({ damEarTags }) => ({ damEarTags })
  }
]

export const registration = createJourney(steps)
```

- `schema`: validated with `abortEarly: false` and `allowUnknown: true`, against the whole record, so a rule can refer to another step's answer.
- `context(options, saved)`: what the schema's rules refer to with `Joi.ref('$name')`, from the options the page passes and the record as it is saved.
- `appliesTo(record)`: whether the record goes through the step. Absent when every record does.
- `clearsOnChange`: answers that no longer hold when the step's own answers change. They are removed from the record `withAnswers` returns.

Typing the steps as `Step<TRecord, TOptions>[]` types the journey: its questions then take and give `TRecord`, and take `TOptions`.

| Question                                       | Answer                                                                                                                                                                                     |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `validateStep(page, record, values, options?)` | `{ errors, warnings }`, each a list of `{ field, code }` in the schema's order, from judging the page's answers as part of the record they would be saved on                               |
| `withAnswers(page, record, answers)`           | the record to save: the page's answers replaced, and the answers they invalidate removed                                                                                                   |
| `nextPage(page, record)`                       | the page of the step the record goes through next; `undefined` after its last                                                                                                              |
| `previousPage(page, record)`                   | the page of the step the record went through before; `undefined` for the first                                                                                                             |
| `pageOwed(page, record)`                       | the page to send the record to instead: the earlier step with an answer missing or, for a step the record does not go through, the last one it does. `undefined` when it belongs on `page` |
| `firstUnansweredPage(record)`                  | the page of the first step the record goes through with an answer yet to be saved; `undefined` when every step has been                                                                    |
| `firstIncompleteStep(record, options)`         | the first step the record goes through whose answers are missing or wrong; `undefined` when the record is complete                                                                         |

A step is answered once the record has every answer its schema marks `.required()`. An answer left `.optional()` never holds a record back, so `pageOwed` and `firstUnansweredPage` do not send a record to a step for it. An answer has three states on a record: absent, not yet answered; `null`, answered with nothing given; a string, the answer. For an answer that may be left empty but whose page must still be saved, require it and allow `null`: `Joi.string().allow(null).required()`. An answer required only by a condition (`.when()`) counts as optional here; `firstIncompleteStep`, which runs the rules, still finds it.

- `trimAnswers(answers)` returns a page's answers with surrounding spaces removed, for passing to `validateStep`. It takes strings only.
- `blankAsNull(answers)` returns a page's answers with each blank one given as `null`, as a form posts an answer left empty as `''`: `blankAsNull(trimAnswers(request.payload))`. It takes strings only.
- A rule with no message of its own gives Joi's wording as its code.
- The questions that take a page throw for a page no step has.

Joi is not a dependency of this package: a journey only calls the schemas it is given.

### Environment variables

The package reads no environment variables itself. It takes all its settings from the `config` object the consuming app passes in. In the example above, `MAINTENANCE_ENABLED` and `MAINTENANCE_AVAILABLE_FROM` are variables the hub defines in its own config.

## Building a spoke

A working spoke that uses this package is in [lis-dev](https://github.com/DEFRA/lis-dev) at
`templates/unicorn-home`; its README lists each shared pattern with the file that shows it. Create a
new spoke from it with `.bin/new-spoke` in lis-dev.

## Prerequisites

- Node.js 24 (see `.nvmrc`, use `nvm use`)
- To check changes against a consuming app: a local clone of [lis-dev](https://github.com/DEFRA/lis-dev) with its one-time setup done

## Setup

### Development

```bash
nvm use
npm install
```

### Test

There are no tools to install beyond `npm install`. Tests use [Vitest](https://vitest.dev/).

## Running in development

This is a library, so it has no server of its own. To try a change in a consuming app without
publishing, link the local copy into the lis-dev stack:

```bash
cd lis-dev
.bin/sideload link infra/ui-services # every installed copy now points at this repo
.bin/sideload up front-office       # optional: run the consumer locally with hot reload
.bin/sideload unlink infra/ui-services # when done
```

## Running tests

```bash
npm test                 # unit tests
npm run test:coverage    # with coverage
npm run lint             # ESLint
npm run format:check     # Prettier
```

Before releasing a change, also run the tests of each consuming repo against the linked package.

## Pipelines

Build, versioning and publishing run in GitHub Actions (`.github/workflows`) using the shared
composite actions in [lis-github-actions](https://github.com/DEFRA/lis-github-actions):

- **Pull request to `main`** (`pull-request.yml`): calculate the version, build, test and pack,
  and Sonar analysis
- **Push to a `feature/` or `hotfix/` branch** (`prerelease.yml`): the same, then a prerelease
  tag if the Sonar quality gate passes
- **Merge to `main`** (`release.yml`): the same, then a release tag if the Sonar quality gate
  passes
- **Version tag pushed** (`publish.yml`): publish the package built for that tag to
  [npm](https://www.npmjs.com/package/@defra/lis-infra-ui-services); a prerelease goes under the
  `alpha` dist-tag, so consumers only get it by asking for that exact version

Versions come from git tags (SemVer). After a merge, wait for the publish job to finish before
bumping the package in consuming repos.

## Branching policy

The repo uses mainline development. Branch from `main` and name the branch:

- `feature/LREG-<ticket>-<short-kebab-description>`
- `hotfix/LREG-<ticket>-<short-kebab-description>`

`LREG` must be uppercase, because the GitHub ruleset rejects other branch names. Rebase onto `main`
rather than merging `main` in.

## Contributing to this project

- Follow the [Defra software development standards](https://github.com/DEFRA/software-development-standards).
- `npm install` sets up a pre-commit hook (Husky) that runs the security audit, format check and lint.
- Open a pull request against `main` using the PR template. CI must pass and the Sonar quality gate must be green before merge.
- Feature branches bump the minor version and hotfix branches the patch version. While the package is on 0.x, a breaking change to the public API ships as a minor version, so call it out in the PR so consumers can update.

## Licence

THIS INFORMATION IS LICENSED UNDER THE CONDITIONS OF THE OPEN GOVERNMENT LICENCE found at:

<http://www.nationalarchives.gov.uk/doc/open-government-licence/version/3>

The following attribution statement MUST be cited in your products and applications when using this information.

> Contains public sector information licensed under the Open Government licence v3

### About the licence

The Open Government Licence (OGL) was developed by the Controller of His Majesty's Stationery Office (HMSO) to enable information providers in the public sector to license the use and re-use of their information under a common open licence.

It is designed to encourage use and re-use of information freely and flexibly, with only a few conditions.
