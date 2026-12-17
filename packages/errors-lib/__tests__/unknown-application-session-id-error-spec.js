/*
 * CDP Migration
 * Changes: checks the error directly instead of in a catch
 */

import { UnknownApplicationSessionIdError } from '../src/errors.js'

const applicationSessionId = 'mock application session ID'
const errorMessage = 'mock error message'

describe('Validation errors', () => {
  it('should supplement a standard Error with an application session ID', async () => {
    const err = new UnknownApplicationSessionIdError(applicationSessionId, errorMessage)
    expect(err.applicationSessionId).toBe(applicationSessionId)
    expect(err.message).toBe(errorMessage)
  })
})
