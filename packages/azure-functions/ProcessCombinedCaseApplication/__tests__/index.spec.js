/*
 * CDP Migration
 * Changes: tests are async; mocks set with plain imports, not
 *   isolateModulesAsync; each test has its own request, so the test without a
 *   reference no longer blanks the shared one; checks the queries' arguments,
 *   the message and the response body; the test without a reference uses the
 *   real createApplicationReference and checks it fails; malformed content test
 *   sends an empty body; added a test for a failing query; test data that
 *   looked real replaced; test data trimmed
 */

import processCombinedCaseApplication from '../index.mjs'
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

const applicationReference = 'BNGREG-TEST1-ATST3'

const buildRequestBody = ({ reference = '' } = {}) => ({
  combinedCase: {
    applicant: {
      id: 'mock contact ID',
      role: 'agent'
    },
    registrationDetails: {
      habitats: {
        baseline: [
          {
            habitatType: 'Cropland - Cereal crops',
            baselineReference: '1',
            module: 'Baseline',
            state: 'Habitat',
            condition: 'Condition Assessment N/A',
            area: {
              beforeEnhancement: 1.324,
              afterEnhancement: 0
            },
            measurementUnits: 'hectares'
          }
        ],
        proposed: [
          {
            habitatType: 'Grassland - Other neutral grassland',
            baselineReference: '',
            module: 'Created',
            state: 'Habitat',
            condition: 'Good',
            strategicSignificance: 'Area/compensation not in local strategy/ no local strategy',
            advanceCreation: 0,
            delayedCreation: 0,
            area: 1.324,
            measurementUnits: 'hectares'
          }
        ]
      },
      landBoundaryGridReference: 'SE170441',
      landBoundaryHectares: 2,
      legalAgreementType: '759150001',
      enhancementWorkStartDate: '2023-01-01T00:00:00.000Z',
      legalAgreementEndDate: '2057-01-01T00:00:00.000Z',
      habitatPlanIncludedLegalAgreementYesNo: 'Yes',
      landowners: {
        organisation: [],
        individual: [
          {
            firstName: 'test',
            lastName: 'test',
            email: 'test@example.com'
          }
        ]
      },
      conservationCovernantResponsibleBodies: [
        {
          responsibleBodyName: 'test'
        }
      ]
    },
    allocationDetails: {
      gainSite: {
        offsiteUnitChange: {
          habitat: 0,
          hedge: 0,
          watercourse: 0
        }
      },
      habitats: {
        allocated: [
          {
            habitatId: 'HAB-00000000-0',
            area: 1.324,
            module: 'Created',
            state: 'Habitat',
            measurementUnits: 'hectares'
          }
        ]
      },
      development: {
        localPlanningAuthority: {
          code: 'E60000251',
          name: 'Test Valley LPA'
        },
        planningReference: 'test',
        name: 'test'
      }
    },
    files: [
      {
        contentMediaType: 'application/pdf',
        fileType: 'land-ownership',
        fileSize: 13264,
        fileLocation: 'mock-session-id/land-ownership/lopfile1.pdf',
        fileName: 'lopfile1.pdf'
      },
      {
        contentMediaType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileType: 'legal-agreement',
        fileSize: 7377,
        fileLocation: 'mock-session-id/legal-agreement/testDoc.docx',
        fileName: 'testDoc.docx'
      }
    ],
    applicationReference: reference,
    submittedOn: '2024-08-09T14:43:44.753Z',
    payment: {
      reference,
      method: 'BACS'
    },
    agent: {
      clientType: 'individual',
      clientAddress: {
        type: 'uk',
        line1: 'Horizon House',
        town: 'Bristol',
        line2: 'Deanery Road',
        postcode: 'BS1 5AH',
        county: ''
      },
      clientNameIndividual: {
        firstName: 'test',
        lastName: 'test'
      },
      clientEmail: 'test@example.com',
      clientPhoneNumber: '07700 900000'
    }
  }
})

describe('Processing an application', () => {
  const postApplication = async (body) => {
    await processCombinedCaseApplication(getContext(), { body })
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

    const res = await postApplication(buildRequestBody({ reference: applicationReference }))

    expect(res.status).toEqual(200)
    expect(JSON.parse(res.body)).toEqual({ applicationReference })
    expect(getApplicationStatus).toHaveBeenCalledTimes(1)
    expect(getApplicationStatus).toHaveBeenCalledWith(expect.anything(), [applicationReference])
    expect(deleteApplicationSession).toHaveBeenCalledTimes(1)
    expect(deleteApplicationSession).toHaveBeenCalledWith(expect.anything(), [applicationReference])
    expect(insertApplicationStatus).toHaveBeenCalledTimes(1)
    expect(insertApplicationStatus).toHaveBeenCalledWith(expect.anything(), [applicationReference, applicationStatuses.submitted])
    expect(createApplicationReference).not.toHaveBeenCalled()
    expect(getContext().bindings.outputSbQueue).toEqual(buildRequestBody({ reference: applicationReference }))
  })

  it('should fail to process an application with a submitted status', async () => {
    getApplicationStatus.mockResolvedValue({
      rows: [{ application_status: applicationStatuses.submitted }]
    })

    const res = await postApplication(buildRequestBody({ reference: applicationReference }))

    expect(res.status).toEqual(400)
    expect(res.body).toBeInstanceOf(DuplicateApplicationReferenceError)
    expect(res.body.applicationReference).toEqual(applicationReference)
    expect(res.body.message).toEqual('Application reference has already been processed')
    expect(getApplicationStatus).toHaveBeenCalledWith(expect.anything(), [applicationReference])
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

    const res = await postApplication(buildRequestBody({ reference: applicationReference }))

    expect(res.status).toEqual(400)
    expect(res.body).toBe(error)
    expect(getContext().bindings.outputSbQueue).toBeUndefined()
  })
})
