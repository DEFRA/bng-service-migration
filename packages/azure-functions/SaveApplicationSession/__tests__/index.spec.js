/*
 * CDP Migration
 * Changes: tests are async; mocks set with plain imports, not
 *   isolateModulesAsync; removed the mocks of
 *   getProjectNameByApplicationReference, a query that doesn't exist; the tests
 *   of query results replaced by tests against a real database, in
 *   non-submit-functions-with-database.spec.js
 */

// Requests refused before any query runs. The rest are in
// Shared/__tests__/non-submit-functions-with-database.spec.js

import saveApplicationSession from '../index.mjs'
import {
  createApplicationReference,
  createCreditsAppReference,
  saveApplicationSession as saveApplicationSessionQuery,
  updateProjectName
} from '../../Shared/db-queries.js'
import { getContext } from '../../.jest/setup.js'

jest.mock('@defra/bng-connectors-lib')
jest.mock('../../Shared/db-queries.js')

describe('Save Application Session', () => {
  const postSession = async (body) => {
    await saveApplicationSession(getContext(), { body })
    return getContext().res
  }

  it('Should fail to save a request if a contact ID is missing, do no db queries and not send a notificaton', async () => {
    process.env.SEND_NOTIFICATION_WHEN_APPLICATION_SESSION_SAVED = 'true'

    const res = await postSession({
      'application-type': 'Registration',
      'application-reference': ''
    })

    expect(res.status).toEqual(400)
    expect(res.body).toEqual('{}')
    expect(createApplicationReference).not.toHaveBeenCalled()
    expect(createCreditsAppReference).not.toHaveBeenCalled()
    expect(updateProjectName).not.toHaveBeenCalled()
    expect(saveApplicationSessionQuery).not.toHaveBeenCalled()
    expect(getContext().bindings.savedApplicationSessionNotificationQueue).toBeUndefined()
  })

  it('Should fail to save a request if an application type is missing, do no db queries and not send a notificaton', async () => {
    process.env.SEND_NOTIFICATION_WHEN_APPLICATION_SESSION_SAVED = 'true'

    const res = await postSession({
      'contact-id': 'mock-contact-id',
      'application-reference': ''
    })

    expect(res.status).toEqual(400)
    expect(res.body).toEqual('{}')
    expect(createApplicationReference).not.toHaveBeenCalled()
    expect(createCreditsAppReference).not.toHaveBeenCalled()
    expect(updateProjectName).not.toHaveBeenCalled()
    expect(saveApplicationSessionQuery).not.toHaveBeenCalled()
    expect(getContext().bindings.savedApplicationSessionNotificationQueue).toBeUndefined()
  })
})
