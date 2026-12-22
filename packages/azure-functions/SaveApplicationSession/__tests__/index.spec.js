/*
 * CDP Migration
 * Changes: tests are async; mocks set with plain imports, not
 *   isolateModulesAsync; checks the queries' arguments and the session saved;
 *   removed the mocks of getProjectNameByApplicationReference, a query that
 *   doesn't exist; the new reference tests send what the webapp sends on a
 *   first save, one for each application type, in place of an empty reference;
 *   the notification sent is checked in a test of its own; the project name
 *   tests send a project name; added tests for project names of allocations
 *   and combined cases, an application type the database refuses and a
 *   failing query; sends the function a copy of the session
 */

import { randomUUID } from 'crypto'
import saveApplicationSession from '../index.mjs'
import {
  createApplicationReference,
  createCreditsAppReference,
  saveApplicationSession as saveApplicationSessionQuery,
  updateProjectName
} from '../../Shared/db-queries.js'
import { getContext } from '../../.jest/setup.js'
import { databaseError } from '../../__test-helpers__/postgres.js'

jest.mock('@defra/bng-connectors-lib')
jest.mock('../../Shared/db-queries.js')

const gainSiteReference = 'BNGREG-JDSJ3-A4LI9'
const creditReference = 'BNGCRD-TEST1-T3ST2'

describe('Save Application Session', () => {
  let applicationSessionId

  beforeEach(() => {
    applicationSessionId = randomUUID()
    saveApplicationSessionQuery.mockResolvedValue({
      rows: [{ application_session_id: applicationSessionId }]
    })
  })

  // Sends a copy of the session, as a real request's body is parsed from
  // JSON. The function changes the body it's given, so without the copy the
  // tests' own session would change too, and comparing the saved session with
  // it would always pass.
  const postSession = async (body) => {
    await saveApplicationSession(getContext(), { body: structuredClone(body) })
    return getContext().res
  }

  // The session the function saved, after checking it was saved once, under
  // the given reference
  const savedSession = (reference) => {
    expect(saveApplicationSessionQuery).toHaveBeenCalledTimes(1)
    expect(saveApplicationSessionQuery).toHaveBeenCalledWith(expect.anything(), [
      reference,
      expect.any(String)
    ])
    return JSON.parse(saveApplicationSessionQuery.mock.calls[0][1][1])
  }

  // Each application type keeps its reference under its own key in the
  // session. When that key is missing, the function makes a new reference,
  // stores it under that key, and returns it. Registrations, allocations and
  // combined cases get references from createApplicationReference, credits
  // purchases from createCreditsAppReference.
  //
  // The requests are what the webapp sends on a journey's first save. Starting
  // a journey clears the session and sets only the application type, so the
  // first save has no reference key at all. Before saving, the webapp adds the
  // contact ID, and the organisation ID when the user represents an
  // organisation. It then stores the returned reference under the application
  // type's key. See packages/webapp/src/utils/new-application.js and
  // packages/webapp/src/plugins/on-post-handler.js.
  it.each([
    {
      applicationType: 'Registration',
      referenceKey: 'application-reference',
      reference: gainSiteReference,
      createReference: createApplicationReference,
      otherCreateReference: createCreditsAppReference
    },
    {
      applicationType: 'Allocation',
      referenceKey: 'developer-app-reference',
      reference: gainSiteReference,
      createReference: createApplicationReference,
      otherCreateReference: createCreditsAppReference
    },
    {
      applicationType: 'CreditsPurchase',
      referenceKey: 'credits-purchase-application-reference',
      reference: creditReference,
      createReference: createCreditsAppReference,
      otherCreateReference: createApplicationReference
    },
    {
      applicationType: 'CombinedCase',
      referenceKey: 'combined-case-application-reference',
      reference: gainSiteReference,
      createReference: createApplicationReference,
      otherCreateReference: createCreditsAppReference
    }
  ])('Should generate a reference when a valid $applicationType request with no reference is saved', async (testCase) => {
    const { reference, referenceKey, createReference, otherCreateReference } = testCase
    createReference.mockResolvedValue({
      rows: [{ application_reference: reference }]
    })
    const session = {
      'contact-id': 'mock-contact-id',
      'application-type': testCase.applicationType,
      'organisation-id': 'mock-organisation-id'
    }

    const res = await postSession(session)

    expect(res.status).toEqual(200)
    expect(res.body).toEqual(`"${reference}"`)
    expect(createReference).toHaveBeenCalledTimes(1)
    expect(createReference).toHaveBeenCalledWith(expect.anything(), [
      'mock-contact-id',
      testCase.applicationType,
      'mock-organisation-id'
    ])
    expect(otherCreateReference).not.toHaveBeenCalled()
    expect(savedSession(reference)).toEqual({
      ...session,
      [referenceKey]: reference
    })
  })

  it('Should update a project name when a valid request is saved using a contact ID and application type Allocation', async () => {
    const session = {
      'contact-id': 'mock-contact-id',
      'application-type': 'Allocation',
      'developer-app-reference': gainSiteReference,
      'developer-planning-development-name': 'mock development'
    }

    const res = await postSession(session)

    expect(res.status).toEqual(200)
    expect(res.body).toEqual(`"${gainSiteReference}"`)
    expect(createApplicationReference).not.toHaveBeenCalled()
    expect(createCreditsAppReference).not.toHaveBeenCalled()
    expect(updateProjectName).toHaveBeenCalledTimes(1)
    expect(updateProjectName).toHaveBeenCalledWith(expect.anything(), [
      gainSiteReference,
      'mock development'
    ])
    expect(savedSession(gainSiteReference)).toEqual(session)
  })

  // A combined case keeps its project name under the same key as an
  // allocation. See packages/webapp/src/utils/combined-case-application.js.
  it('Should update a project name when a valid request is saved using a contact ID and application type CombinedCase', async () => {
    const session = {
      'contact-id': 'mock-contact-id',
      'application-type': 'CombinedCase',
      'combined-case-application-reference': gainSiteReference,
      'developer-planning-development-name': 'mock development'
    }

    const res = await postSession(session)

    expect(res.status).toEqual(200)
    expect(res.body).toEqual(`"${gainSiteReference}"`)
    expect(createApplicationReference).not.toHaveBeenCalled()
    expect(createCreditsAppReference).not.toHaveBeenCalled()
    expect(updateProjectName).toHaveBeenCalledTimes(1)
    expect(updateProjectName).toHaveBeenCalledWith(expect.anything(), [
      gainSiteReference,
      'mock development'
    ])
    expect(savedSession(gainSiteReference)).toEqual(session)
  })

  it('Should update a project name when a valid request is saved using a contact ID and application type Credit Purchase', async () => {
    const session = {
      'contact-id': 'mock-contact-id',
      'application-type': 'CreditsPurchase',
      'credits-purchase-application-reference': creditReference,
      'credits-purchase-planning-development-name': 'mock project name'
    }

    const res = await postSession(session)

    expect(res.status).toEqual(200)
    expect(res.body).toEqual(`"${creditReference}"`)
    expect(createApplicationReference).not.toHaveBeenCalled()
    expect(createCreditsAppReference).not.toHaveBeenCalled()
    expect(updateProjectName).toHaveBeenCalledTimes(1)
    expect(updateProjectName).toHaveBeenCalledWith(expect.anything(), [
      creditReference,
      'mock project name'
    ])
    expect(savedSession(creditReference)).toEqual(session)
  })

  it('Should send a notification when notifications are enabled and a valid request\'s session is saved', async () => {
    process.env.SEND_NOTIFICATION_WHEN_APPLICATION_SESSION_SAVED = 'true'

    const res = await postSession({
      'contact-id': 'mock-contact-id',
      'application-type': 'Registration',
      'application-reference': gainSiteReference
    })

    expect(res.status).toEqual(200)
    expect(getContext().bindings.savedApplicationSessionNotificationQueue).toStrictEqual({
      id: applicationSessionId,
      notificationType: 'email'
    })
  })

  it('Should save a valid session with contact ID, application type and reference. A notification should not be sent by default', async () => {
    const session = {
      'contact-id': 'mock-contact-id',
      'application-type': 'Registration',
      'application-reference': gainSiteReference
    }

    const res = await postSession(session)

    expect(res.status).toEqual(200)
    expect(res.body).toEqual(`"${gainSiteReference}"`)
    expect(createApplicationReference).not.toHaveBeenCalled()
    expect(createCreditsAppReference).not.toHaveBeenCalled()
    expect(updateProjectName).not.toHaveBeenCalled()
    expect(savedSession(gainSiteReference)).toEqual(session)
    expect(getContext().bindings.savedApplicationSessionNotificationQueue).toBeUndefined()
  })

  it('Should save a valid session with contact ID, application type and reference. A notification should not be sent if disabled through configuration', async () => {
    process.env.SEND_NOTIFICATION_WHEN_APPLICATION_SESSION_SAVED = 'false'
    const session = {
      'contact-id': 'mock-contact-id',
      'application-type': 'Registration',
      'application-reference': gainSiteReference
    }

    const res = await postSession(session)

    expect(res.status).toEqual(200)
    expect(res.body).toEqual(`"${gainSiteReference}"`)
    expect(createApplicationReference).not.toHaveBeenCalled()
    expect(savedSession(gainSiteReference)).toEqual(session)
    expect(getContext().bindings.savedApplicationSessionNotificationQueue).toBeUndefined()
  })

  // Records today's behaviour: the function doesn't check the application type,
  // so for a type it doesn't know it finds no reference and asks the database
  // for a new one of that type. The database refuses it (application_type
  // only allows the four types), and the caller gets a 400 with the database
  // error's details. The mock refuses as the database does; database.spec.js
  // checks the refusal is real
  it('Should return the database error if the application type isn\'t one the database knows', async () => {
    createApplicationReference.mockRejectedValue(databaseError())

    const res = await postSession({
      'contact-id': 'mock-contact-id',
      'application-type': 'Unknown'
    })

    expect(res.status).toEqual(400)
    expect(JSON.parse(res.body)).toEqual({
      code: 'XX000',
      detail: 'mock database error detail'
    })
    expect(createApplicationReference).toHaveBeenCalledWith(expect.anything(), [
      'mock-contact-id',
      'Unknown',
      undefined
    ])
    expect(updateProjectName).not.toHaveBeenCalled()
    expect(saveApplicationSessionQuery).not.toHaveBeenCalled()
  })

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

  // Records today's behaviour: a failing query gives a 400 with the database
  // error's details in the body. A database failure isn't the caller's fault,
  // and its details shouldn't leave the service
  it('Should return the database error\'s details if a query fails, and not send a notification', async () => {
    process.env.SEND_NOTIFICATION_WHEN_APPLICATION_SESSION_SAVED = 'true'
    saveApplicationSessionQuery.mockRejectedValue(databaseError())

    const res = await postSession({
      'contact-id': 'mock-contact-id',
      'application-type': 'Registration',
      'application-reference': gainSiteReference
    })

    expect(res.status).toEqual(400)
    expect(JSON.parse(res.body)).toEqual({
      code: 'XX000',
      detail: 'mock database error detail'
    })
    expect(getContext().bindings.savedApplicationSessionNotificationQueue).toBeUndefined()
  })
})
