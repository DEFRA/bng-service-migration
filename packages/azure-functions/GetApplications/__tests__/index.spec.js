/*
 * CDP Migration
 * Changes: tests are async; mocks set with plain imports, not
 *   isolateModulesAsync; each test has its own request; failure tests check
 *   this function's queries; removed the "no reference" test, as the function
 *   takes no reference; the tests of query results replaced by tests against a
 *   real database, in non-submit-functions-with-database.spec.js
 */

// Requests refused before any query runs. The rest are in
// Shared/__tests__/non-submit-functions-with-database.spec.js

import getApplicationsByContactIdAndApplicationType from '../index.mjs'
import {
  getApplicationCountByContactIdAndOrganisationId,
  getApplicationStatusesByContactIdAndOrganisationIdAndApplicationType
} from '../../Shared/db-queries.js'
import { getContext } from '../../.jest/setup.js'
jest.mock('../../Shared/db-queries.js')

describe('Get Applications', () => {
  const postGetApplications = async (body) => {
    await getApplicationsByContactIdAndApplicationType(getContext(), { body })
    return getContext().res
  }

  it('Should fail if no contact ID', async () => {
    const res = await postGetApplications({ applicationType: 'mock application type' })

    expect(res.status).toEqual(400)
    expect(res.body).toEqual('{}')
    expect(getApplicationCountByContactIdAndOrganisationId).not.toHaveBeenCalled()
    expect(getApplicationStatusesByContactIdAndOrganisationIdAndApplicationType).not.toHaveBeenCalled()
  })

  it('Should fail if no application type', async () => {
    const res = await postGetApplications({ contactId: 'mock contact ID' })

    expect(res.status).toEqual(400)
    expect(res.body).toEqual('{}')
    expect(getApplicationCountByContactIdAndOrganisationId).not.toHaveBeenCalled()
    expect(getApplicationStatusesByContactIdAndOrganisationIdAndApplicationType).not.toHaveBeenCalled()
  })
})
