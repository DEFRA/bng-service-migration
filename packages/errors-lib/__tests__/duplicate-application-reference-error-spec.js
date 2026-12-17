/*
 * CDP Migration
 * Changes: checks the error directly instead of in a catch
 */

import { DuplicateApplicationReferenceError } from '../src/errors.js'

const applicationReference = 'mock application session ID'
const errorMessage = 'mock error message'

describe('Validation errors', () => {
  it('should supplement a standard Error with an application session ID', async () => {
    const err = new DuplicateApplicationReferenceError(applicationReference, errorMessage)
    expect(err.applicationReference).toBe(applicationReference)
    expect(err.message).toBe(errorMessage)
  })
})
