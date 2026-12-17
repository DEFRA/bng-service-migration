/*
 * CDP Migration
 * Changes: checks the error directly instead of in a catch
 */

import { ValidationError } from '../src/errors.js'

const errorCode = 'mock error code'
const errorMessage = 'mock error message'

describe('Validation errors', () => {
  it('should supplement a standard Error with an error code', async () => {
    const err = new ValidationError(errorCode, errorMessage)
    expect(err.code).toBe(errorCode)
    expect(err.message).toBe(errorMessage)
  })
})
