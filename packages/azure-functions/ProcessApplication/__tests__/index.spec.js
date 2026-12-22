/*
 * CDP Migration
 * Changes: tests are async; mocks set with plain imports, not
 *   isolateModulesAsync; each test has its own request; checks the queries'
 *   arguments, the message and the response body; checks the new reference goes
 *   into the payment; checks organisationId isn't sent; malformed content test
 *   sends an empty body; added a test for a failing query; test data that
 *   looked real replaced; test data trimmed
 */

import processApplication from '../index.mjs'
import {
  createApplicationReference,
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

const gainSiteReference = 'BNGREG-TEST1-ATST1'

// What the webapp sends: the application, with the user's organisation ID
// beside it. The reference is blank if the application was never saved.
const buildRequestBody = ({ reference = '' } = {}) => ({
  landownerGainSiteRegistration: {
    applicant: {
      id: 'mock contact ID',
      role: 'landowner'
    },
    gainSiteReference: reference,
    landBoundaryGridReference: 'SE170441',
    landBoundaryHectares: 2,
    submittedOn: '2022-10-03T09:29:14.909Z',
    files: [{
      contentMediaType: 'application/msword',
      fileType: 'legal-agreement',
      fileSize: '0.01',
      fileLocation: 'mock-session-id/legal-agreement/legal-agreement.doc',
      fileName: 'legal-agreement.doc'
    }],
    payment: {
      caseType: 'registration',
      fee: 639,
      reference,
      type: 'BACS'
    }
  },
  organisationId: 'mock organisation ID'
})

// The message is the application only, without the organisation ID
const expectedMessage = () => ({
  landownerGainSiteRegistration: buildRequestBody({ reference: gainSiteReference }).landownerGainSiteRegistration
})

describe('Processing an application', () => {
  const postApplication = async (body) => {
    await processApplication(getContext(), { body })
    return getContext().res
  }

  it('Should process valid application without a reference successfully', async () => {
    createApplicationReference.mockResolvedValue({
      rows: [{ application_reference: gainSiteReference }]
    })

    const res = await postApplication(buildRequestBody())

    expect(res.status).toEqual(200)
    expect(JSON.parse(res.body)).toEqual({ gainSiteReference })
    expect(createApplicationReference).toHaveBeenCalledTimes(1)
    expect(createApplicationReference).toHaveBeenCalledWith(expect.anything(), [
      'mock contact ID',
      'Registration',
      'mock organisation ID'
    ])
    expect(insertApplicationStatus).toHaveBeenCalledTimes(1)
    expect(insertApplicationStatus).toHaveBeenCalledWith(expect.anything(), [gainSiteReference, applicationStatuses.submitted])
    expect(getApplicationStatus).not.toHaveBeenCalled()
    expect(deleteApplicationSession).not.toHaveBeenCalled()
    // The new reference goes into the payment too
    expect(getContext().bindings.outputSbQueue).toEqual(expectedMessage())
  })

  it('Should process valid application with a reference successfully', async () => {
    getApplicationStatus.mockResolvedValue({ rows: [] })

    const res = await postApplication(buildRequestBody({ reference: gainSiteReference }))

    expect(res.status).toEqual(200)
    expect(JSON.parse(res.body)).toEqual({ gainSiteReference })
    expect(getApplicationStatus).toHaveBeenCalledTimes(1)
    expect(getApplicationStatus).toHaveBeenCalledWith(expect.anything(), [gainSiteReference])
    expect(deleteApplicationSession).toHaveBeenCalledTimes(1)
    expect(deleteApplicationSession).toHaveBeenCalledWith(expect.anything(), [gainSiteReference])
    expect(insertApplicationStatus).toHaveBeenCalledTimes(1)
    expect(insertApplicationStatus).toHaveBeenCalledWith(expect.anything(), [gainSiteReference, applicationStatuses.submitted])
    expect(createApplicationReference).not.toHaveBeenCalled()
    expect(getContext().bindings.outputSbQueue).toEqual(expectedMessage())
  })

  it('Should fail to process an application with a submitted status', async () => {
    getApplicationStatus.mockResolvedValue({
      rows: [{ application_status: applicationStatuses.submitted }]
    })

    const res = await postApplication(buildRequestBody({ reference: gainSiteReference }))

    expect(res.status).toEqual(400)
    expect(res.body).toBeInstanceOf(DuplicateApplicationReferenceError)
    expect(res.body.applicationReference).toEqual(gainSiteReference)
    expect(res.body.message).toEqual('Application reference has already been processed')
    expect(getApplicationStatus).toHaveBeenCalledWith(expect.anything(), [gainSiteReference])
    expect(createApplicationReference).not.toHaveBeenCalled()
    expect(deleteApplicationSession).not.toHaveBeenCalled()
    expect(insertApplicationStatus).not.toHaveBeenCalled()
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

  // Records today's behaviour: a failing query gives a 400 with the database
  // error as the body, so the caller gets the database's details. A database
  // failure isn't the caller's fault, and its details shouldn't leave the
  // service
  it('Should return the database error and send nothing if a query fails', async () => {
    getApplicationStatus.mockResolvedValue({ rows: [] })
    const error = databaseError()
    insertApplicationStatus.mockRejectedValue(error)

    const res = await postApplication(buildRequestBody({ reference: gainSiteReference }))

    expect(res.status).toEqual(400)
    expect(res.body).toBe(error)
    expect(getContext().bindings.outputSbQueue).toBeUndefined()
  })
})
