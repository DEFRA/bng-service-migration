/*
 * CDP Migration
 * New file: tests of the four submit functions against a real database, in
 *   place of tests that mocked the queries
 */

import { randomUUID } from 'crypto'
import { DuplicateApplicationReferenceError } from '@defra/bng-errors-lib'
import processApplication from '../../ProcessApplication/index.mjs'
import processCombinedCaseApplication from '../../ProcessCombinedCaseApplication/index.mjs'
import processCreditsPurchaseApplication from '../../ProcessCreditsPurchaseApplication/index.mjs'
import processDeveloperApplication from '../../ProcessDeveloperApplication/index.mjs'
import applicationStatuses from '../application-statuses.js'
import {
  createApplicationReference,
  createCreditsAppReference,
  insertApplicationStatus,
  saveApplicationSession
} from '../db-queries.js'
import { getContext } from '../../.jest/setup.js'
import { setUpDatabase } from '../../__test-helpers__/database.js'

// The functions run against the unit tests' own Postgres. Only the send isn't real: a function puts its message on
// its output binding, and the Azure host, which isn't running here, would send it to Service Bus.
describe('Submitting an application, with a database', () => {
  const db = setUpDatabase()

  // Sends a copy, as a real request's body is parsed from JSON and the functions change the body they're given
  const submit = async (submitFunction, body) => {
    await submitFunction(getContext(), { body: structuredClone(body) })
    return getContext().res
  }

  const message = () => getContext().bindings.outputSbQueue

  const storedStatuses = async (reference) => {
    const result = await db.query('SELECT application_status FROM bng.application_status WHERE application_reference = $1', [reference])
    return result.rows.map(row => row.application_status)
  }

  const storedSessions = async (reference) => {
    const result = await db.query('SELECT application_session FROM bng.application_session WHERE application_reference = $1', [reference])
    return result.rows.map(row => row.application_session)
  }

  const landApplication = (contactId, reference) => ({
    landownerGainSiteRegistration: {
      applicant: { id: contactId, role: 'landowner' },
      gainSiteReference: reference,
      landBoundaryGridReference: 'SE170441',
      payment: { caseType: 'registration', fee: 639, reference, type: 'BACS' }
    }
  })

  const submitFunctions = [
    {
      name: 'ProcessApplication',
      submitFunction: processApplication,
      createReference: createApplicationReference,
      applicationType: 'Registration',
      referenceKey: 'gainSiteReference',
      // The webapp sends the organisation ID beside the application. It isn't part of the message.
      buildBody: (contactId, reference) => ({ ...landApplication(contactId, reference), organisationId: randomUUID() }),
      buildMessage: landApplication
    },
    {
      name: 'ProcessDeveloperApplication',
      submitFunction: processDeveloperApplication,
      createReference: createApplicationReference,
      applicationType: 'Allocation',
      referenceKey: 'allocationReference',
      buildBody: (contactId, reference) => ({
        developerRegistration: {
          applicant: { id: contactId, role: 'individual' },
          allocationReference: reference,
          payment: { reference, method: 'BACS' }
        }
      })
    },
    {
      name: 'ProcessCreditsPurchaseApplication',
      submitFunction: processCreditsPurchaseApplication,
      createReference: createCreditsAppReference,
      applicationType: 'CreditsPurchase',
      referenceKey: 'creditReference',
      buildBody: (contactId, reference) => ({
        creditsPurchase: {
          applicant: { id: contactId },
          products: [{ code: 'A', qty: 1 }],
          creditReference: reference
        }
      })
    },
    {
      name: 'ProcessCombinedCaseApplication',
      submitFunction: processCombinedCaseApplication,
      createReference: createApplicationReference,
      applicationType: 'CombinedCase',
      referenceKey: 'applicationReference',
      buildBody: (contactId, reference) => ({
        combinedCase: {
          applicant: { id: contactId, role: 'agent' },
          applicationReference: reference,
          payment: { reference, method: 'BACS' }
        }
      })
    }
  ]

  describe.each(submitFunctions)('$name', ({ submitFunction, createReference, applicationType, referenceKey, buildBody, buildMessage = buildBody }) => {
    // An application saved but not submitted yet
    const saveApplication = async (contactId) => {
      const result = await createReference(db, [contactId, applicationType, null])
      const reference = result.rows[0].application_reference
      await saveApplicationSession(db, [reference, JSON.stringify({ saved: true })])
      return reference
    }

    it('Should mark a saved application as submitted, delete its session and send it', async () => {
      const contactId = randomUUID()
      const reference = await saveApplication(contactId)
      const otherReference = await saveApplication(contactId)

      const res = await submit(submitFunction, buildBody(contactId, reference))

      expect(res.status).toEqual(200)
      expect(JSON.parse(res.body)).toEqual({ [referenceKey]: reference })
      expect(await storedStatuses(reference)).toEqual([applicationStatuses.submitted])
      expect(await storedSessions(reference)).toEqual([])
      expect(message()).toEqual(buildMessage(contactId, reference))
      // The contact's other application is left alone
      expect(await storedStatuses(otherReference)).toEqual([])
      expect(await storedSessions(otherReference)).toEqual([{ saved: true }])
    })

    it('Should refuse an application already submitted, change nothing and send nothing', async () => {
      const contactId = randomUUID()
      const reference = await saveApplication(contactId)
      await insertApplicationStatus(db, [reference, applicationStatuses.submitted])

      const res = await submit(submitFunction, buildBody(contactId, reference))

      expect(res.status).toEqual(400)
      expect(res.body).toBeInstanceOf(DuplicateApplicationReferenceError)
      expect(res.body.applicationReference).toEqual(reference)
      expect(res.body.message).toEqual('Application reference has already been processed')
      expect(await storedStatuses(reference)).toEqual([applicationStatuses.submitted])
      expect(await storedSessions(reference)).toEqual([{ saved: true }])
      expect(message()).toBeUndefined()
    })

    // Records today's behaviour: a failing query gives a 400 with the database error as the body, so the caller gets
    // the database's details. Those shouldn't leave the service, and most database failures aren't the caller's fault.
    // Here the database refuses a status for a reference that doesn't exist.
    it('Should return the database error and send nothing if a query fails', async () => {
      const res = await submit(submitFunction, buildBody(randomUUID(), 'BNGREG-TEST1-ATST1'))

      expect(res.status).toEqual(400)
      expect(res.body).toMatchObject({
        code: '23503',
        table: 'application_status',
        constraint: 'fk_application_reference'
      })
      expect(message()).toBeUndefined()
    })
  })

  it('ProcessApplication should create a reference for an application without one, submit it and send it', async () => {
    const contactId = randomUUID()
    const organisationId = randomUUID()

    const res = await submit(processApplication, { ...landApplication(contactId, ''), organisationId })

    expect(res.status).toEqual(200)
    const stored = await db.query(
      'SELECT application_reference, application_type, organisation_id FROM bng.application_reference WHERE contact_id = $1',
      [contactId]
    )
    expect(stored.rows).toEqual([{
      application_reference: expect.stringMatching(/^BNGREG-/),
      application_type: 'Registration',
      organisation_id: organisationId
    }])
    const reference = stored.rows[0].application_reference
    expect(JSON.parse(res.body)).toEqual({ gainSiteReference: reference })
    expect(await storedStatuses(reference)).toEqual([applicationStatuses.submitted])
    // The new reference goes into the payment too
    expect(message()).toEqual(landApplication(contactId, reference))
  })

  // Records today's behaviour: the function reads applicant.contactId, where the webapp sends applicant.id, so the
  // reference is created with no contact ID, which the database refuses, and a submission without a reference fails.
  // Left as it is, as the webapp always sends a reference.
  it('ProcessCreditsPurchaseApplication should fail to process an application without a reference, and send nothing', async () => {
    const res = await submit(processCreditsPurchaseApplication, {
      creditsPurchase: { applicant: { id: randomUUID() }, creditReference: null }
    })

    expect(res.status).toEqual(400)
    expect(res.body).toMatchObject({ code: '23502', column: 'contact_id' })
    expect(message()).toBeUndefined()
  })
})
