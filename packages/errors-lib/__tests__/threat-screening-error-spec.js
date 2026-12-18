/*
 * CDP Migration
 * Changes: checks the error directly instead of in a catch
 */

import { ThreatScreeningError } from '../src/errors.js'

const threatScreeningDetails = {}

describe('Threat screening errors', () => {
  it('should supplement a standard Error with threat screening failure details', async () => {
    const err = new ThreatScreeningError(threatScreeningDetails)
    expect(err.threatScreeningDetails).toStrictEqual(threatScreeningDetails)
  })
})
