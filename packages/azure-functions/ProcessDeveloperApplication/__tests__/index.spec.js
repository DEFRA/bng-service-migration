/*
 * CDP Migration
 * Changes: tests are async; mocks set with plain imports, not
 *   isolateModulesAsync; each test has its own request; checks the queries'
 *   arguments, the message and the response body; the test without a
 *   reference uses the real createApplicationReference and checks it fails;
 *   malformed content test sends an empty body; added a test for a failing
 *   query; test data that looked real replaced; test data trimmed
 */

import processDeveloperApplication from '../index.mjs'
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

const allocationReference = 'BNGREG-TEST1-ATST2'

const buildRequestBody = ({ reference = '' } = {}) => ({
  developerRegistration: {
    applicant: {
      id: '1234567890',
      role: 'individual'
    },
    isLandownerLeaseholder: 'yes',
    gainSite: {
      reference: 'AZ00000000',
      offsiteUnitChange: {
        habitat: 0,
        hedge: 0,
        watercourse: 0
      }
    },
    habitats: {
      allocated: [
        {
          habitatId: '1234ABC',
          area: 0.9,
          module: 'Created',
          state: 'Habitat',
          measurementUnits: 'hectares'
        },
        {
          habitatId: '9876DEF',
          area: 0.3,
          module: 'Created',
          state: 'Hedge',
          measurementUnits: 'kilometres'
        }
      ]
    },
    files: [
      {
        contentMediaType: 'developer-upload-metric',
        fileType: 'developer-upload-metric',
        fileSize: 5131037,
        fileLocation: 'mock/developer-upload-metric/Sample Metric File.xlsm',
        fileName: 'Sample Metric File.xlsm',
        optional: false
      },
      {
        contentMediaType: 'developer-planning-decision-notice-file-type',
        fileType: 'developer-planning-decision-notice',
        fileSize: 123456,
        fileLocation: 'mock/developer-planning-notice/ABC.pdf',
        fileName: 'ABC.pdf',
        optional: false
      }
    ],
    development: {
      localPlanningAuthority: {
        code: '',
        name: 'Secretary of State'
      },
      planningReference: '12345',
      name: 'houses'
    },
    allocationReference: reference,
    payment: {
      reference,
      method: 'BACS'
    },
    submittedOn: '2024-05-23T21:30:51.226Z'
  }
})

describe('Processing an application', () => {
  const postApplication = async (body) => {
    await processDeveloperApplication(getContext(), { body })
    return getContext().res
  }

  // Records today's behaviour: the function creates the reference with no
  // values, so the real createApplicationReference throws a TypeError before
  // it queries the database, and a submission without a reference fails. Left
  // as it is, as the webapp always sends a reference.
  it('should fail to process an application without a reference number', async () => {
    const { createApplicationReference: realCreateApplicationReference } = jest.requireActual('../../Shared/db-queries.js')
    createApplicationReference.mockImplementation(realCreateApplicationReference)

    const res = await postApplication(buildRequestBody())

    expect(res.status).toEqual(400)
    expect(res.body).toBeInstanceOf(TypeError)
    expect(createApplicationReference).toHaveBeenCalledTimes(1)
    expect(createApplicationReference).toHaveBeenCalledWith(expect.anything())
    expect(insertApplicationStatus).not.toHaveBeenCalled()
    expect(getApplicationStatus).not.toHaveBeenCalled()
    expect(deleteApplicationSession).not.toHaveBeenCalled()
    expect(getContext().bindings.outputSbQueue).toBeUndefined()
  })

  it('should process valid application with a reference number successfully', async () => {
    getApplicationStatus.mockResolvedValue({ rows: [] })

    const res = await postApplication(buildRequestBody({ reference: allocationReference }))

    expect(res.status).toEqual(200)
    expect(JSON.parse(res.body)).toEqual({ allocationReference })
    expect(getApplicationStatus).toHaveBeenCalledTimes(1)
    expect(getApplicationStatus).toHaveBeenCalledWith(expect.anything(), [allocationReference])
    expect(deleteApplicationSession).toHaveBeenCalledTimes(1)
    expect(deleteApplicationSession).toHaveBeenCalledWith(expect.anything(), [allocationReference])
    expect(insertApplicationStatus).toHaveBeenCalledTimes(1)
    expect(insertApplicationStatus).toHaveBeenCalledWith(expect.anything(), [allocationReference, applicationStatuses.submitted])
    expect(createApplicationReference).not.toHaveBeenCalled()
    expect(getContext().bindings.outputSbQueue).toEqual(buildRequestBody({ reference: allocationReference }))
  })

  it('should fail to process an application with a submitted status', async () => {
    getApplicationStatus.mockResolvedValue({
      rows: [{ application_status: applicationStatuses.submitted }]
    })

    const res = await postApplication(buildRequestBody({ reference: allocationReference }))

    expect(res.status).toEqual(400)
    expect(res.body).toBeInstanceOf(DuplicateApplicationReferenceError)
    expect(res.body.applicationReference).toEqual(allocationReference)
    expect(res.body.message).toEqual('Application reference has already been processed')
    expect(getApplicationStatus).toHaveBeenCalledWith(expect.anything(), [allocationReference])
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

    const res = await postApplication(buildRequestBody({ reference: allocationReference }))

    expect(res.status).toEqual(400)
    expect(res.body).toBe(error)
    expect(getContext().bindings.outputSbQueue).toBeUndefined()
  })
})
