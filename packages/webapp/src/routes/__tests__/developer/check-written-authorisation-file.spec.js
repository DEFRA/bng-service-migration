/*
 * CDP Migration
 * Changes: removed a duplicate test; removed a space from the end of a test
 *   name; renamed test helpers to start with expect
 */

import constants from '../../../utils/constants.js'
import { expectGetRequest, expectPostRequest } from '../helpers/server.js'
import * as azureStorage from '../../../utils/azure-storage.js'
const url = constants.routes.DEVELOPER_CHECK_WRITTEN_AUTHORISATION_FILE
jest.mock('../../../utils/azure-storage.js')

describe(url, () => {
  describe('GET', () => {
    it(`should render the ${url.substring(1)} view`, async () => {
      await expectGetRequest({ url })
    })

    it(`should render the ${url.substring(1)} view with sub heading if needed`, async () => {
      const sessionData = {}
      sessionData[constants.redisKeys.DEVELOPER_IS_AGENT] = constants.APPLICANT_IS_AGENT.YES
      sessionData[constants.redisKeys.DEVELOPER_LANDOWNER_OR_LEASEHOLDER] = constants.DEVELOPER_IS_LANDOWNER_OR_LEASEHOLDER.NO
      const res = await expectGetRequest({ url }, 200, sessionData)
      expect(res.payload).toContain('Proof of permission 1 of 2')
    })
  })

  describe('POST', () => {
    let postOptions
    beforeEach(() => {
      postOptions = {
        url,
        payload: {}
      }
    })
    it('should allow confirmation that the correct written authorisation file has been uploaded', async () => {
      postOptions.payload.checkWrittenAuthorisation = 'yes'
      const response = await expectPostRequest(postOptions)
      expect(response.headers.location).toBe(constants.routes.DEVELOPER_UPLOAD_CONSENT_TO_ALLOCATE_GAINS)
    })

    it('should redirect to tasklist if is landowner', async () => {
      postOptions.payload.checkWrittenAuthorisation = 'yes'
      const sessionData = {}
      sessionData[constants.redisKeys.DEVELOPER_LANDOWNER_OR_LEASEHOLDER] = constants.DEVELOPER_IS_LANDOWNER_OR_LEASEHOLDER.YES
      const response = await expectPostRequest(postOptions, 302, sessionData)
      expect(response.headers.location).toBe(constants.routes.DEVELOPER_TASKLIST)
    })

    it('should allow an alternative written authorisation file to be uploaded', async () => {
      const spy = jest.spyOn(azureStorage, 'deleteBlobFromContainers')
      postOptions.payload.checkWrittenAuthorisation = 'no'
      const response = await expectPostRequest(postOptions)
      expect(response.headers.location).toBe(constants.routes.DEVELOPER_UPLOAD_WRITTEN_AUTHORISATION)
      expect(spy).toHaveBeenCalledTimes(1)
    })

    it('should detect an invalid response from user', async () => {
      const response = await expectPostRequest(postOptions, 200)
      expect(response.payload).toContain('Select yes if this is the correct file')
    })

    it('should redirect to consent to allocate gains if not a landowner', async () => {
      postOptions.payload.checkWrittenAuthorisation = 'yes'
      const sessionData = {}
      sessionData[constants.redisKeys.DEVELOPER_LANDOWNER_OR_LEASEHOLDER] = constants.DEVELOPER_IS_LANDOWNER_OR_LEASEHOLDER.NO
      const response = await expectPostRequest(postOptions, 302, sessionData)
      expect(response.headers.location).toBe(constants.routes.DEVELOPER_UPLOAD_CONSENT_TO_ALLOCATE_GAINS)
    })

    it('should redirect to check and submit if user is a landowner and started their journey there', async () => {
      postOptions.payload.checkWrittenAuthorisation = 'yes'
      const sessionData = {}
      sessionData[constants.redisKeys.DEVELOPER_LANDOWNER_OR_LEASEHOLDER] = constants.DEVELOPER_IS_LANDOWNER_OR_LEASEHOLDER.YES
      sessionData[constants.redisKeys.CHECK_AND_SUBMIT_JOURNEY_ROUTE] = 'check-and-submit'
      const response = await expectPostRequest(postOptions, 302, sessionData)
      expect(response.headers.location).toBe('check-and-submit')
    })
  })
})
