import { createCopy } from './create-copy.js'

export { createCopy, errorMessages, messageCode } from './create-copy.js'

/** The lookup for this package's own JavaScript, over its own language file. */
export const sharedCopy = createCopy()
