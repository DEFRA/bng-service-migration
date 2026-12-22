/*
 * CDP Migration
 * Changes: tests are async; mocks set with plain imports, not
 *   isolateModulesAsync; checks the queries' arguments; each test has its own
 *   request; failure tests check this function's queries; removed the "no
 *   reference" test, as the function takes no reference; added a test for a
 *   failing query
 */

import getApplicationsByContactIdAndApplicationType from '../index.mjs'
import {
  getApplicationCountByContactIdAndOrganisationId,
  getApplicationStatusesByContactIdAndOrganisationIdAndApplicationType
} from '../../Shared/db-queries.js'
import { getContext } from '../../.jest/setup.js'
import { databaseError } from '../../__test-helpers__/postgres.js'
jest.mock('../../Shared/db-queries.js')

describe('Get Applications', () => {
  const postGetApplications = async (body) => {
    await getApplicationsByContactIdAndApplicationType(getContext(), { body })
    return getContext().res
  }

  it('Should get all applications of a particular type associated with a contact ID', async () => {
    const applications = [{
      applicationReference: 'mock application reference 1',
      lastUpdated: 'mock last updated 1',
      applicationStatus: 'mock application status 1'
    }, {
      applicationReference: 'mock application reference 2',
      lastUpdated: 'mock last updated 2',
      applicationStatus: 'mock application status 2'
    }]
    getApplicationCountByContactIdAndOrganisationId.mockResolvedValue({
      rows: [{
        contact_id: 'mock contact ID',
        application_count: applications.length
      }]
    })
    getApplicationStatusesByContactIdAndOrganisationIdAndApplicationType.mockResolvedValue({
      rows: [{
        application_reference: 'mock application reference 1',
        date_modified: 'mock last updated 1',
        application_status: 'mock application status 1'
      }, {
        application_reference: 'mock application reference 2',
        date_modified: 'mock last updated 2',
        application_status: 'mock application status 2'
      }]
    })

    const res = await postGetApplications({
      contactId: 'mock contact ID',
      organisationId: 'mock organisation ID',
      applicationType: 'mock application type'
    })

    expect(res.status).toEqual(200)
    expect(res.body).toEqual(applications)
    expect(getApplicationCountByContactIdAndOrganisationId).toHaveBeenCalledTimes(1)
    expect(getApplicationCountByContactIdAndOrganisationId).toHaveBeenCalledWith(expect.anything(), [
      'mock contact ID',
      'mock organisation ID'
    ])
    expect(getApplicationStatusesByContactIdAndOrganisationIdAndApplicationType).toHaveBeenCalledTimes(1)
    expect(getApplicationStatusesByContactIdAndOrganisationIdAndApplicationType).toHaveBeenCalledWith(expect.anything(), [
      'mock contact ID',
      'mock organisation ID',
      'mock application type'
    ])
  })

  it('Should get all applications with project name for credits purchase', async () => {
    const applications = [{
      projectName: 'mock project name',
      applicationReference: 'mock application reference 1',
      lastUpdated: 'mock last updated 1',
      applicationStatus: 'mock application status 1'
    }]
    getApplicationCountByContactIdAndOrganisationId.mockResolvedValue({
      rows: [{
        contact_id: 'mock contact ID',
        application_count: applications.length
      }]
    })
    getApplicationStatusesByContactIdAndOrganisationIdAndApplicationType.mockResolvedValue({
      rows: [{
        application_reference: 'mock application reference 1',
        date_modified: 'mock last updated 1',
        application_status: 'mock application status 1',
        project_name: 'mock project name'
      }]
    })

    const res = await postGetApplications({
      contactId: 'mock contact ID',
      applicationType: 'CreditsPurchase'
    })

    expect(res.status).toEqual(200)
    expect(res.body).toEqual(applications)
    expect(getApplicationCountByContactIdAndOrganisationId).toHaveBeenCalledTimes(1)
    expect(getApplicationStatusesByContactIdAndOrganisationIdAndApplicationType).toHaveBeenCalledWith(expect.anything(), [
      'mock contact ID',
      undefined,
      'CreditsPurchase'
    ])
  })

  it('Should return an empty list if no applications are associated with a contact ID', async () => {
    getApplicationCountByContactIdAndOrganisationId.mockResolvedValue({
      rows: [{
        contact_id: 'mock contact ID',
        application_count: 0
      }]
    })

    const res = await postGetApplications({
      contactId: 'mock contact ID',
      applicationType: 'mock application type'
    })

    expect(res.status).toEqual(200)
    expect(res.body).toEqual([])
    expect(getApplicationCountByContactIdAndOrganisationId).toHaveBeenCalledTimes(1)
    expect(getApplicationStatusesByContactIdAndOrganisationIdAndApplicationType).not.toHaveBeenCalled()
  })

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

  // Records today's behaviour: a failing query gives a 400 with the database
  // error's details in the body. A database failure isn't the caller's fault,
  // and its details shouldn't leave the service
  it('Should return the database error\'s details if a query fails', async () => {
    getApplicationCountByContactIdAndOrganisationId.mockRejectedValue(databaseError())

    const res = await postGetApplications({
      contactId: 'mock contact ID',
      applicationType: 'mock application type'
    })

    expect(res.status).toEqual(400)
    expect(JSON.parse(res.body)).toEqual({
      code: 'XX000',
      detail: 'mock database error detail'
    })
    expect(getApplicationStatusesByContactIdAndOrganisationIdAndApplicationType).not.toHaveBeenCalled()
  })
})
