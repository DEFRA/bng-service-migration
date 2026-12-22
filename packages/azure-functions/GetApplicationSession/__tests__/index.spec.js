/*
 * CDP Migration
 * Changes: tests are async; mocks set with plain imports, not
 *   isolateModulesAsync; checks the query's arguments; each test has its own
 *   request; the session found has data in it, so it differs from "not
 *   found"; added tests for no session found and for a failing query
 */

import getApplicationSession from '../index.mjs'
import { getApplicationSessionByReferenceContactIdAndApplicationType } from '../../Shared/db-queries.js'
import { getContext } from '../../.jest/setup.js'
import { databaseError } from '../../__test-helpers__/postgres.js'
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

  it('Should get an application if contact ID application type and reference present', async () => {
    const applicationSession = {
      'application-reference': 'mock application reference',
      'land-boundary-checked': true
    }
    getApplicationSessionByReferenceContactIdAndApplicationType.mockResolvedValue({
      rows: [{ application_session: applicationSession }]
    })

    const res = await postGetApplicationSession(validRequest)

    expect(res.status).toEqual(200)
    expect(JSON.parse(res.body)).toEqual(applicationSession)
    expect(getApplicationSessionByReferenceContactIdAndApplicationType).toHaveBeenCalledTimes(1)
    expect(getApplicationSessionByReferenceContactIdAndApplicationType).toHaveBeenCalledWith(expect.anything(), [
      'mock application reference',
      'mock contact ID',
      'mock application type'
    ])
  })

  it('Should return an empty object if no application session is found', async () => {
    getApplicationSessionByReferenceContactIdAndApplicationType.mockResolvedValue({ rows: [] })

    const res = await postGetApplicationSession(validRequest)

    expect(res.status).toEqual(200)
    expect(JSON.parse(res.body)).toEqual({})
  })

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

  // Records today's behaviour: a failing query gives a 400 with the database
  // error's details in the body. A database failure isn't the caller's fault,
  // and its details shouldn't leave the service
  it('Should return the database error\'s details if the query fails', async () => {
    getApplicationSessionByReferenceContactIdAndApplicationType.mockRejectedValue(databaseError())

    const res = await postGetApplicationSession(validRequest)

    expect(res.status).toEqual(400)
    expect(JSON.parse(res.body)).toEqual({
      code: 'XX000',
      detail: 'mock database error detail'
    })
  })
})
