/*
 * CDP Migration
 * New file: tests against a real database of the four functions that use it
 *   but don't submit, in place of tests that mocked the queries
 */

import { randomUUID } from 'crypto'
import getApplications from '../../GetApplications/index.mjs'
import getApplicationSession from '../../GetApplicationSession/index.mjs'
import isPointInEngland from '../../IsPointInEngland/index.mjs'
import saveApplicationSession from '../../SaveApplicationSession/index.mjs'
import submissionStatuses from '../application-statuses.js'
import {
  createApplicationReference,
  createCreditsAppReference,
  insertApplicationStatus,
  saveApplicationSession as saveApplicationSessionQuery,
  updateProjectName
} from '../db-queries.js'
import { getContext } from '../../.jest/setup.js'
import { setUpDatabase } from '../../__test-helpers__/database.js'

const unusedReference = 'BNGREG-TEST1-ATST1'

describe('The functions that don\'t submit, with a database', () => {
  const db = setUpDatabase()

  // Sends a copy, as a real request's body is parsed from JSON. SaveApplicationSession changes the body it's given,
  // so without the copy a test's own session would change too, and comparing the saved session with it would always pass.
  const post = async (azureFunction, body) => {
    await azureFunction(getContext(), { body: structuredClone(body) })
    return getContext().res
  }

  const newReference = async (contactId, applicationType, organisationId = null) => {
    const createReference = applicationType === 'CreditsPurchase' ? createCreditsAppReference : createApplicationReference
    const result = await createReference(db, [contactId, applicationType, organisationId])
    return result.rows[0].application_reference
  }

  describe('IsPointInEngland', () => {
    it.each([
      { place: 'Westminster', easting: 530000, northing: 179500, expected: true },
      { place: 'Edinburgh', easting: 325900, northing: 673500, expected: false }
    ])('Should return $expected for $place', async ({ easting, northing, expected }) => {
      const res = await post(isPointInEngland, { point: { easting, northing } })

      expect(res.status).toEqual(200)
      expect(res.body).toEqual({ isPointInEngland: expected })
    })

    // Records today's behaviour: isNaN(null) is false, so a null coordinate passes the function's check and goes to
    // the database, which answers false. It should be refused, as a missing coordinate is
    it('Should answer false for a null easting', async () => {
      const res = await post(isPointInEngland, { point: { easting: null, northing: 179500 } })

      expect(res.status).toEqual(200)
      expect(res.body).toEqual({ isPointInEngland: false })
    })

    // Records today's behaviour: isNaN('') is false too, so an empty coordinate also goes to the database, which
    // refuses it. The caller gets the database error's details, which shouldn't leave the service
    it('Should return the database error\'s details for an empty easting', async () => {
      const res = await post(isPointInEngland, { point: { easting: '', northing: 179500 } })

      expect(res.status).toEqual(400)
      expect(JSON.parse(res.body)).toMatchObject({ code: '22P02', routine: 'numeric_in' })
    })
  })

  describe('GetApplicationSession', () => {
    it('Should get the session saved for a contact ID, application type and reference', async () => {
      const contactId = randomUUID()
      const applicationReference = await newReference(contactId, 'Registration')
      const session = { 'application-reference': applicationReference, 'land-boundary-checked': true }
      await saveApplicationSessionQuery(db, [applicationReference, JSON.stringify(session)])

      const res = await post(getApplicationSession, { applicationReference, contactId, applicationType: 'Registration' })

      expect(res.status).toEqual(200)
      expect(JSON.parse(res.body)).toEqual(session)
    })

    it('Should return an empty object if no session is found', async () => {
      const contactId = randomUUID()
      const applicationReference = await newReference(contactId, 'Registration')

      const res = await post(getApplicationSession, { applicationReference, contactId, applicationType: 'Registration' })

      expect(res.status).toEqual(200)
      expect(JSON.parse(res.body)).toEqual({})
    })

    // Records today's behaviour: a failing query gives a 400 with the database error's details in the body. Those
    // shouldn't leave the service, and most database failures aren't the caller's fault. Here the database refuses a
    // contact ID that isn't a UUID.
    it('Should return the database error\'s details if the query fails', async () => {
      const res = await post(getApplicationSession, {
        applicationReference: unusedReference,
        contactId: 'not a UUID',
        applicationType: 'Registration'
      })

      expect(res.status).toEqual(400)
      expect(JSON.parse(res.body)).toMatchObject({ code: '22P02', routine: 'string_to_uuid' })
    })
  })

  describe('GetApplications', () => {
    it('Should get a contact\'s applications of one type, for one organisation', async () => {
      const contactId = randomUUID()
      const organisationId = randomUUID()
      const inProgress = await newReference(contactId, 'Registration', organisationId)
      await saveApplicationSessionQuery(db, [inProgress, JSON.stringify({})])
      const submitted = await newReference(contactId, 'Registration', organisationId)
      await insertApplicationStatus(db, [submitted, submissionStatuses.submitted])
      // Left out of the list: another type, and no organisation
      const allocation = await newReference(contactId, 'Allocation', organisationId)
      await saveApplicationSessionQuery(db, [allocation, JSON.stringify({})])
      const noOrganisation = await newReference(contactId, 'Registration')
      await saveApplicationSessionQuery(db, [noOrganisation, JSON.stringify({})])

      const res = await post(getApplications, { contactId, organisationId, applicationType: 'Registration' })

      expect(res.status).toEqual(200)
      expect(res.body).toEqual([
        { applicationReference: inProgress, projectName: null, lastUpdated: expect.any(Date), applicationStatus: 'IN PROGRESS' },
        { applicationReference: submitted, projectName: null, lastUpdated: expect.any(Date), applicationStatus: 'RECEIVED' }
      ])
    })

    it('Should get a credits purchase with its project name, for a contact with no organisation', async () => {
      const contactId = randomUUID()
      const reference = await newReference(contactId, 'CreditsPurchase')
      await updateProjectName(db, [reference, 'mock project name'])
      await saveApplicationSessionQuery(db, [reference, JSON.stringify({})])

      const res = await post(getApplications, { contactId, applicationType: 'CreditsPurchase' })

      expect(res.status).toEqual(200)
      expect(res.body).toEqual([
        { applicationReference: reference, projectName: 'mock project name', lastUpdated: expect.any(Date), applicationStatus: 'IN PROGRESS' }
      ])
    })

    it('Should return an empty list for a contact with no applications', async () => {
      const res = await post(getApplications, { contactId: randomUUID(), applicationType: 'Registration' })

      expect(res.status).toEqual(200)
      expect(res.body).toEqual([])
    })

    // Records today's behaviour, as for GetApplicationSession
    it('Should return the database error\'s details if a query fails', async () => {
      const res = await post(getApplications, { contactId: 'not a UUID', applicationType: 'Registration' })

      expect(res.status).toEqual(400)
      expect(JSON.parse(res.body)).toMatchObject({ code: '22P02', routine: 'string_to_uuid' })
    })
  })

  describe('SaveApplicationSession', () => {
    const notification = () => getContext().bindings.savedApplicationSessionNotificationQueue

    const storedApplications = async (contactId) => {
      const result = await db.query(
        'SELECT application_reference, application_type, organisation_id, project_name FROM bng.application_reference WHERE contact_id = $1',
        [contactId]
      )
      return result.rows
    }

    const storedSessions = async (reference) => {
      const result = await db.query(
        'SELECT application_session_id, application_session FROM bng.application_session WHERE application_reference = $1',
        [reference]
      )
      return result.rows
    }

    // Each application type keeps its reference under its own key in the session. When that key is missing, the
    // function makes a new reference, stores it under that key, and returns it.
    //
    // The requests are what the webapp sends on a journey's first save. Starting a journey clears the session and sets
    // only the application type, so the first save has no reference key at all. Before saving, the webapp adds the
    // contact ID, and the organisation ID when the user represents an organisation. It then stores the returned
    // reference under the application type's key. See packages/webapp/src/utils/new-application.js and
    // packages/webapp/src/plugins/on-post-handler.js.
    it.each([
      { applicationType: 'Registration', referenceKey: 'application-reference', prefix: 'BNGREG' },
      { applicationType: 'Allocation', referenceKey: 'developer-app-reference', prefix: 'BNGREG' },
      { applicationType: 'CreditsPurchase', referenceKey: 'credits-purchase-application-reference', prefix: 'BNGCRD' },
      { applicationType: 'CombinedCase', referenceKey: 'combined-case-application-reference', prefix: 'BNGREG' }
    ])('Should create a reference when a $applicationType with no reference is saved', async ({ applicationType, referenceKey, prefix }) => {
      const contactId = randomUUID()
      const organisationId = randomUUID()
      const session = {
        'contact-id': contactId,
        'application-type': applicationType,
        'organisation-id': organisationId
      }

      const res = await post(saveApplicationSession, session)

      expect(res.status).toEqual(200)
      const reference = JSON.parse(res.body)
      expect(await storedApplications(contactId)).toEqual([{
        application_reference: reference,
        application_type: applicationType,
        organisation_id: organisationId,
        project_name: null
      }])
      expect(reference).toMatch(new RegExp(`^${prefix}-`))
      expect(await storedSessions(reference)).toEqual([{
        application_session_id: expect.any(String),
        application_session: { ...session, [referenceKey]: reference }
      }])
    })

    // A combined case keeps its project name under the same key as an allocation. See
    // packages/webapp/src/utils/combined-case-application.js.
    it.each([
      { applicationType: 'Allocation', referenceKey: 'developer-app-reference', projectNameKey: 'developer-planning-development-name' },
      { applicationType: 'CombinedCase', referenceKey: 'combined-case-application-reference', projectNameKey: 'developer-planning-development-name' },
      { applicationType: 'CreditsPurchase', referenceKey: 'credits-purchase-application-reference', projectNameKey: 'credits-purchase-planning-development-name' }
    ])('Should update the project name when a $applicationType with a reference is saved', async ({ applicationType, referenceKey, projectNameKey }) => {
      const contactId = randomUUID()
      const reference = await newReference(contactId, applicationType)
      const session = {
        'contact-id': contactId,
        'application-type': applicationType,
        [referenceKey]: reference,
        [projectNameKey]: 'mock development'
      }

      const res = await post(saveApplicationSession, session)

      expect(res.status).toEqual(200)
      expect(res.body).toEqual(`"${reference}"`)
      expect(await storedApplications(contactId)).toEqual([
        expect.objectContaining({ application_reference: reference, project_name: 'mock development' })
      ])
      expect(await storedSessions(reference)).toEqual([
        expect.objectContaining({ application_session: session })
      ])
    })

    it.each([
      { setting: 'not set', value: undefined },
      { setting: 'set to false', value: 'false' }
    ])('Should save a registration with a reference, and not send a notification when notifications are $setting', async ({ value }) => {
      if (value) {
        process.env.SEND_NOTIFICATION_WHEN_APPLICATION_SESSION_SAVED = value
      }
      const contactId = randomUUID()
      const reference = await newReference(contactId, 'Registration')
      // Registrations have no project name of their own, so saving one leaves this alone
      await updateProjectName(db, [reference, 'mock project name'])
      const session = {
        'contact-id': contactId,
        'application-type': 'Registration',
        'application-reference': reference
      }

      const res = await post(saveApplicationSession, session)

      expect(res.status).toEqual(200)
      expect(res.body).toEqual(`"${reference}"`)
      expect(await storedApplications(contactId)).toEqual([
        expect.objectContaining({ application_reference: reference, project_name: 'mock project name' })
      ])
      expect(await storedSessions(reference)).toEqual([
        expect.objectContaining({ application_session: session })
      ])
      expect(notification()).toBeUndefined()
    })

    it('Should send a notification when notifications are enabled and a session is saved', async () => {
      process.env.SEND_NOTIFICATION_WHEN_APPLICATION_SESSION_SAVED = 'true'
      const contactId = randomUUID()
      const reference = await newReference(contactId, 'Registration')

      const res = await post(saveApplicationSession, {
        'contact-id': contactId,
        'application-type': 'Registration',
        'application-reference': reference
      })

      expect(res.status).toEqual(200)
      const [{ application_session_id: id }] = await storedSessions(reference)
      expect(notification()).toStrictEqual({ id, notificationType: 'email' })
    })

    // Records today's behaviour: the function doesn't check the application type, so for a type it doesn't know it
    // finds no reference and asks the database for a new one of that type. The database refuses it, and the caller
    // gets a 400 with the database error's details
    it('Should return the database error\'s details if the application type isn\'t one the database knows', async () => {
      const contactId = randomUUID()

      const res = await post(saveApplicationSession, { 'contact-id': contactId, 'application-type': 'Unknown' })

      expect(res.status).toEqual(400)
      expect(JSON.parse(res.body)).toMatchObject({ code: '22P02', routine: 'enum_in' })
      expect(await storedApplications(contactId)).toEqual([])
    })

    // Records today's behaviour, as for GetApplicationSession. Here the database refuses a session for a reference that
    // doesn't exist
    it('Should return the database error\'s details if a query fails, and not send a notification', async () => {
      process.env.SEND_NOTIFICATION_WHEN_APPLICATION_SESSION_SAVED = 'true'

      const res = await post(saveApplicationSession, {
        'contact-id': randomUUID(),
        'application-type': 'Registration',
        'application-reference': unusedReference
      })

      expect(res.status).toEqual(400)
      expect(JSON.parse(res.body)).toMatchObject({
        code: '23503',
        table: 'application_session',
        constraint: 'fk_application_reference'
      })
      expect(notification()).toBeUndefined()
    })
  })
})
