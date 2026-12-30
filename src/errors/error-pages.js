import { sharedCopy } from '../copy/index.js'

export const pageNotFound = {
  view: 'error/page-not-found',
  pageTitle: sharedCopy('LRS-0010') // LRS-0010 Page not found
}

export const notAuthorised = {
  view: 'error/not-authorised',
  pageTitle: sharedCopy('LRS-0017') // LRS-0017 Sorry, you are not authorised to view this page
}

export const serviceUnavailable = {
  view: 'error/service-unavailable',
  pageTitle: sharedCopy('LRS-0022') // LRS-0022 Sorry, the service is unavailable
}

export const problemWithService = {
  view: 'error/problem-with-service',
  pageTitle: sharedCopy('LRS-0026') // LRS-0026 Sorry, there is a problem with the service
}

export const currentlyUnavailable = {
  view: 'error/currently-unavailable',
  pageTitle: sharedCopy('LRS-0026') // LRS-0026 Sorry, there is a problem with the service
}
