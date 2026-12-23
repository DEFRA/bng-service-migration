/*
 * CDP Migration
 * Changes: tests are async; mocks set with plain imports, not
 *   isolateModulesAsync; each test has its own request; the tests of query
 *   results replaced by tests against a real database, in
 *   non-submit-functions-with-database.spec.js
 */

// Requests refused before any query runs. The rest are in
// Shared/__tests__/non-submit-functions-with-database.spec.js

import getApplicationSession from '../index.mjs'
import { getApplicationSessionByReferenceContactIdAndApplicationType } from '../../Shared/db-queries.js'
import { getContext } from '../../.jest/setup.js'
jest.mock('@defra/bng-connectors-lib')
jest.mock('../../Shared/db-queries.js')

const validRequest = {
  applicationReference: 'mock application reference',
  contactId: 'mock contact ID',
  applicationType: 'mock application type'
}

describe('Get Application Session', () => {
  const postGetApplicationSession = async (body) => {
    await getApplicationSession(getContext(), { body })
    return getContext().res
  }

  it('Should fail if no contact ID', async () => {
    const res = await postGetApplicationSession({ ...validRequest, contactId: '' })

    expect(res.status).toEqual(400)
    expect(res.body).toEqual('{}')
    expect(getApplicationSessionByReferenceContactIdAndApplicationType).not.toHaveBeenCalled()
  })

  it('Should fail if no application type', async () => {
    const res = await postGetApplicationSession({ ...validRequest, applicationType: '' })

    expect(res.status).toEqual(400)
    expect(res.body).toEqual('{}')
    expect(getApplicationSessionByReferenceContactIdAndApplicationType).not.toHaveBeenCalled()
  })

  it('Should fail if no reference', async () => {
    const res = await postGetApplicationSession({ ...validRequest, applicationReference: '' })

    expect(res.status).toEqual(400)
    expect(res.body).toEqual('{}')
    expect(getApplicationSessionByReferenceContactIdAndApplicationType).not.toHaveBeenCalled()
  })
})
