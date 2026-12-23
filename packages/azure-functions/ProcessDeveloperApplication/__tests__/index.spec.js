/*
 * CDP Migration
 * Changes: tests are async; mocks set with plain imports, not
 *   isolateModulesAsync; the test without a reference has its own request, uses
 *   the real createApplicationReference and checks it fails; malformed content
 *   test sends an empty body; the other tests replaced by tests against a real
 *   database, in submit-functions-with-database.spec.js
 */

// Requests refused before any query runs. The rest are in
// Shared/__tests__/submit-functions-with-database.spec.js

import processDeveloperApplication from '../index.mjs'
import {
  createApplicationReference,
  deleteApplicationSession,
  getApplicationStatus,
  insertApplicationStatus
} from '../../Shared/db-queries.js'
import { getContext } from '../../.jest/setup.js'

jest.mock('@defra/bng-connectors-lib')
jest.mock('../../Shared/db-queries.js')

describe('Processing an application', () => {
  const postApplication = async (body) => {
    await processDeveloperApplication(getContext(), { body })
    return getContext().res
  }

  // Records today's behaviour: the function creates the reference with no
  // values, so the real createApplicationReference throws a TypeError before
  // it queries the database, and a submission without a reference fails. Left
  // as it is, as the webapp always sends a reference.
  it('should fail to process an application without a reference number', async () => {
    const { createApplicationReference: realCreateApplicationReference } = jest.requireActual('../../Shared/db-queries.js')
    createApplicationReference.mockImplementation(realCreateApplicationReference)

    const res = await postApplication({
      developerRegistration: {
        applicant: { id: 'mock contact ID', role: 'individual' },
        allocationReference: '',
        payment: { reference: '', method: 'BACS' }
      }
    })

    expect(res.status).toEqual(400)
    expect(res.body).toBeInstanceOf(TypeError)
    expect(createApplicationReference).toHaveBeenCalledTimes(1)
    expect(createApplicationReference).toHaveBeenCalledWith(expect.anything())
    expect(insertApplicationStatus).not.toHaveBeenCalled()
    expect(getApplicationStatus).not.toHaveBeenCalled()
    expect(deleteApplicationSession).not.toHaveBeenCalled()
    expect(getContext().bindings.outputSbQueue).toBeUndefined()
  })

  it('Should return 400 response if malformed content', async () => {
    const res = await postApplication({})

    expect(res.status).toEqual(400)
    expect(createApplicationReference).not.toHaveBeenCalled()
    expect(getApplicationStatus).not.toHaveBeenCalled()
    expect(deleteApplicationSession).not.toHaveBeenCalled()
    expect(insertApplicationStatus).not.toHaveBeenCalled()
    expect(getContext().bindings.outputSbQueue).toBeUndefined()
  })
})
