/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done; renamed
 *   test helpers to start with expect
 */

import { expectGetRequest } from '../helpers/server.js'
import constants from '../../../utils/constants.js'
const url = `${constants.routes.CONTINUE_REGISTRATION}/mock-application-reference`

jest.mock('../../../utils/http.js')

describe(url, () => {
  describe('GET', () => {
    it('should load the registration and redirect to the register land task list page', async () => {
      await jest.isolateModulesAsync(async () => {
        jest.resetAllMocks()
        jest.mock('../../../utils/http.js')
        const http = require('../../../utils/http.js')
        http.postJson = jest.fn().mockImplementation(() => {
          return {
            key: 'value'
          }
        })
        const response = await expectGetRequest({ url }, 302, {}, { expectedNumberOfPostJsonCalls: 1 })
        expect(response.headers.location).toEqual(constants.routes.REGISTER_LAND_TASK_LIST)
      })
    })
    it('should redirect to /cannot-view-application if no application returned', async () => {
      await jest.isolateModulesAsync(async () => {
        jest.resetAllMocks()
        jest.mock('../../../utils/http.js')
        const http = require('../../../utils/http.js')
        http.postJson = jest.fn().mockImplementation(() => {
          return {}
        })
        const response = await expectGetRequest({ url }, 302, null, { expectedNumberOfPostJsonCalls: 1 })
        expect(response.headers.location).toEqual('/land/cannot-view-application')
      })
    })
    it('should return a HTTP 400 status code if the URL does not include a registration application reference', async () => {
      await jest.isolateModulesAsync(async () => {
        jest.resetAllMocks()
        jest.mock('../../../utils/http.js')
        const http = require('../../../utils/http.js')
        http.postJson = jest.fn().mockImplementation(() => {
          return {}
        })
        await expectGetRequest({ url: url.substring(0, url.lastIndexOf('/') + 1) }, 400)
      })
    })
    it('should redirect to /cannot-view-application?orgError=true if application returned but organisation doesn\'t match current login', async () => {
      await jest.isolateModulesAsync(async () => {
        jest.resetAllMocks()
        jest.mock('../../../utils/http.js')
        const http = require('../../../utils/http.js')
        http.postJson = jest.fn().mockImplementation(() => {
          return {
            'organisation-id': 'random-org-id'
          }
        })
        const response = await expectGetRequest({ url }, 302, null, { expectedNumberOfPostJsonCalls: 1 })
        expect(response.headers.location).toEqual('/land/cannot-view-application?orgError=true')
      })
    })
  })
})
