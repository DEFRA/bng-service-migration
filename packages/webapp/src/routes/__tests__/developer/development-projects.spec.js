/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done; renamed
 *   test helpers to start with expect
 */

import { expectGetRequest } from '../helpers/server.js'
import constants from '../../../utils/constants.js'
const url = constants.routes.DEVELOPER_DEVELOPMENT_PROJECTS

jest.mock('../../../utils/http.js')

describe(url, () => {
  describe('GET', () => {
    it(`should render the ${url.substring(1)} view`, async () => {
      await jest.isolateModulesAsync(async () => {
        jest.resetAllMocks()
        jest.mock('../../../utils/http.js')
        const http = require('../../../utils/http.js')
        http.postJson = jest.fn().mockImplementation(() => {
          return [{
            applicationReference: 'mock application reference 1',
            lastUpdated: new Date(),
            applicationStatus: 'IN PROGRESS'
          }, {
            applicationReference: 'mock application reference 2',
            lastUpdated: new Date(),
            applicationStatus: 'SUBMITTED'
          }]
        })
        await expectGetRequest({ url }, 200, null, { expectedNumberOfPostJsonCalls: 1 })
      })
    })
  })
})
