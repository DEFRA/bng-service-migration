/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done; renamed
 *   test helpers to start with expect
 */

import { expectGetRequest } from '../helpers/server.js'
import constants from '../../../utils/constants.js'
const url = `${constants.routes.DEVELOPER_CONTINUE_DEVELOPMENT_PROJECT}/mock-application-reference`

jest.mock('../../../utils/http.js')

describe(url, () => {
  describe('GET', () => {
    it('should load the development project and redirect to the development project task list page', async () => {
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
        expect(response.headers.location).toEqual(constants.routes.DEVELOPER_TASKLIST)
      })
    })
    it('should return a HTTP 400 status code if a development project application reference does not exist', async () => {
      await jest.isolateModulesAsync(async () => {
        jest.resetAllMocks()
        jest.mock('../../../utils/http.js')
        const http = require('../../../utils/http.js')
        http.postJson = jest.fn().mockImplementation(() => {
          return {}
        })
        await expectGetRequest({ url }, 400, null, { expectedNumberOfPostJsonCalls: 1 })
      })
    })
    it('should return a HTTP 400 status code if the URL does not include a development project application reference', async () => {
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
    it('should return a HTTP 400 status code if application returned but organisation doesn\'t match current login', async () => {
      await jest.isolateModulesAsync(async () => {
        jest.resetAllMocks()
        jest.mock('../../../utils/http.js')
        const http = require('../../../utils/http.js')
        http.postJson = jest.fn().mockImplementation(() => {
          return {
            'organisation-id': 'random-org-id'
          }
        })
        await expectGetRequest({ url }, 400, null, { expectedNumberOfPostJsonCalls: 1 })
      })
    })
  })
})
