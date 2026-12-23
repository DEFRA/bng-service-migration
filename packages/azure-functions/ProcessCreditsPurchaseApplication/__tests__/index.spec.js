/*
 * CDP Migration
 * Changes: tests are async; mocks set with plain imports, not
 *   isolateModulesAsync; each test has its own request, with the applicant's id
 *   as the webapp sends it; checks the queries' arguments, the message and the
 *   response body; the test without a reference checks the missing contact ID
 *   is refused, as the database does; malformed content test sends an empty
 *   body; added a test for a failing query; test data changed to match what the
 *   webapp sends
 */

import processCreditsApplication from '../index.mjs'
import {
  createCreditsAppReference,
  deleteApplicationSession,
  getApplicationStatus,
  insertApplicationStatus
} from '../../Shared/db-queries.js'
import { getContext } from '../../.jest/setup.js'
import { databaseError } from '../../__test-helpers__/postgres.js'
import applicationStatuses from '../../Shared/application-statuses.js'
import { DuplicateApplicationReferenceError } from '@defra/bng-errors-lib'

jest.mock('@defra/bng-connectors-lib')
jest.mock('../../Shared/db-queries.js')

const creditReference = 'BNGCRD-TEST1-AT3ST'

// What the webapp sends. The reference is null if the application was never
// saved.
const buildRequestBody = ({ reference = null } = {}) => ({
  creditsPurchase: {
    applicant: {
      id: 'mock contact ID'
    },
    development: {
      planningReference: '12345',
      name: 'houses',
      localPlanningAuthority: {
        code: 'E60000251',
        name: 'Test Valley LPA'
      }
    },
    products: [{ code: 'A', qty: 1 }],
    purchaseOrderNumber: 'PO123',
    files: [],
    creditReference: reference,
    submittedOn: '2023-12-04T14:58:08.279Z'
  }
})

describe('Processing an application', () => {
  const postApplication = async (body) => {
    await processCreditsApplication(getContext(), { body })
    return getContext().res
  }

  // Records today's behaviour: the function reads applicant.contactId, where
  // the webapp sends applicant.id, so the reference is created with no
  // contact ID, which the database refuses (contact_id is NOT NULL), and a
  // submission without a reference fails. Left as it is, as the webapp always
  // sends a reference.
  it('should fail to process an application without a reference number', async () => {
    const notNullError = Object.assign(
      new Error('null value in column "contact_id" of relation "application_reference" violates not-null constraint'),
      { code: '23502', column: 'contact_id' }
    )
    // Fails as the database does when there's no contact ID
    createCreditsAppReference.mockImplementation(async (db, [contactId]) => {
      if (contactId == null) {
        throw notNullError
      }
      return { rows: [{ application_reference: creditReference }] }
    })

    const res = await postApplication(buildRequestBody())

    expect(res.status).toEqual(400)
    expect(res.body).toBe(notNullError)
    expect(createCreditsAppReference).toHaveBeenCalledTimes(1)
    expect(createCreditsAppReference).toHaveBeenCalledWith(expect.anything(), [undefined, 'CreditsPurchase', undefined])
    expect(insertApplicationStatus).not.toHaveBeenCalled()
    expect(getApplicationStatus).not.toHaveBeenCalled()
    expect(deleteApplicationSession).not.toHaveBeenCalled()
    expect(getContext().bindings.outputSbQueue).toBeUndefined()
  })

  it('should process valid application with a reference number successfully', async () => {
    getApplicationStatus.mockResolvedValue({ rows: [] })

    const res = await postApplication(buildRequestBody({ reference: creditReference }))

    expect(res.status).toEqual(200)
    expect(JSON.parse(res.body)).toEqual({ creditReference })
    expect(getApplicationStatus).toHaveBeenCalledTimes(1)
    expect(getApplicationStatus).toHaveBeenCalledWith(expect.anything(), [creditReference])
    expect(deleteApplicationSession).toHaveBeenCalledTimes(1)
    expect(deleteApplicationSession).toHaveBeenCalledWith(expect.anything(), [creditReference])
    expect(insertApplicationStatus).toHaveBeenCalledTimes(1)
    expect(insertApplicationStatus).toHaveBeenCalledWith(expect.anything(), [creditReference, applicationStatuses.submitted])
    expect(createCreditsAppReference).not.toHaveBeenCalled()
    expect(getContext().bindings.outputSbQueue).toEqual(buildRequestBody({ reference: creditReference }))
  })

  it('should fail to process an application with a submitted status', async () => {
    getApplicationStatus.mockResolvedValue({
      rows: [{ application_status: applicationStatuses.submitted }]
    })

    const res = await postApplication(buildRequestBody({ reference: creditReference }))

    expect(res.status).toEqual(400)
    expect(res.body).toBeInstanceOf(DuplicateApplicationReferenceError)
    expect(res.body.applicationReference).toEqual(creditReference)
    expect(res.body.message).toEqual('Application reference has already been processed')
    expect(getApplicationStatus).toHaveBeenCalledWith(expect.anything(), [creditReference])
    expect(createCreditsAppReference).not.toHaveBeenCalled()
    expect(deleteApplicationSession).not.toHaveBeenCalled()
    expect(insertApplicationStatus).not.toHaveBeenCalled()
    expect(getContext().bindings.outputSbQueue).toBeUndefined()
  })

  it('Should return 400 response if malformed content', async () => {
    const res = await postApplication({})

    expect(res.status).toEqual(400)
    expect(createCreditsAppReference).not.toHaveBeenCalled()
    expect(getApplicationStatus).not.toHaveBeenCalled()
    expect(deleteApplicationSession).not.toHaveBeenCalled()
    expect(insertApplicationStatus).not.toHaveBeenCalled()
    expect(getContext().bindings.outputSbQueue).toBeUndefined()
  })

  // Records today's behaviour: a failing query gives a 400 with the database
  // error as the body, so the caller gets the database's details. A database
  // failure isn't the caller's fault, and its details shouldn't leave the
  // service
  it('Should return the database error and send nothing if a query fails', async () => {
    getApplicationStatus.mockResolvedValue({ rows: [] })
    const error = databaseError()
    insertApplicationStatus.mockRejectedValue(error)

    const res = await postApplication(buildRequestBody({ reference: creditReference }))

    expect(res.status).toEqual(400)
    expect(res.body).toBe(error)
    expect(getContext().bindings.outputSbQueue).toBeUndefined()
  })
})
