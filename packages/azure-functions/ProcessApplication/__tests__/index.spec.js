/*
 * CDP Migration
 * Changes: tests are async; mocks set with plain imports, not
 *   isolateModulesAsync; malformed content test sends an empty body; the other
 *   tests replaced by tests against a real database, in
 *   submit-functions-with-database.spec.js
 */

// Requests refused before any query runs. The rest are in
// Shared/__tests__/submit-functions-with-database.spec.js

import processApplication from '../index.mjs'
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
    await processApplication(getContext(), { body })
    return getContext().res
  }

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
