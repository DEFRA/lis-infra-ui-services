import { sharedCopy } from '../copy/index.js'

export const pageNotFound = {
  view: 'error/page-not-found',
  pageTitle: sharedCopy('shared.title.pageNotFound')
}

export const notAuthorised = {
  view: 'error/not-authorised',
  pageTitle: sharedCopy('shared.title.notAuthorised')
}

export const serviceUnavailable = {
  view: 'error/service-unavailable',
  pageTitle: sharedCopy('shared.title.serviceUnavailable')
}

export const problemWithService = {
  view: 'error/problem-with-service',
  pageTitle: sharedCopy('shared.title.problemWithService')
}

export const currentlyUnavailable = {
  view: 'error/currently-unavailable',
  pageTitle: sharedCopy('shared.title.problemWithService')
}
