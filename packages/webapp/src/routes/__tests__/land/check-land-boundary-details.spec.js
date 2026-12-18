/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done; renamed
 *   test helpers to start with expect
 */

import constants from '../../../utils/constants.js'
import { expectGetRequest } from '../helpers/server.js'

const url = constants.routes.CHECK_LAND_BOUNDARY_DETAILS
const combinedCaseUrl = constants.reusedRoutes.COMBINED_CASE_CHECK_LAND_BOUNDARY_DETAILS

describe(url, () => {
  describe('GET', () => {
    it(`should render the ${url.substring(1)} view`, async () => {
      const res = await expectGetRequest({ url }, 200)
      expect(res.payload).not.toContain('File type')
    })
    it(`should render the ${combinedCaseUrl.substring(1)} view`, async () => {
      const res = await expectGetRequest({ url: combinedCaseUrl }, 200)
      expect(res.payload).not.toContain('File type')
    })
  })
  describe('POST', () => {
    it('should flow to register task list', async () => {
      await jest.isolateModulesAsync(async () => {
        let viewResult
        const redisMap = new Map()
        redisMap.set(constants.redisKeys.APPLICATION_TYPE, constants.applicationTypes.REGISTRATION)
        const checkLandBoundary = require('../../land/check-land-boundary-details')
        const request = {
          yar: redisMap,
          path: checkLandBoundary.default[1].path
        }
        const h = {
          redirect: (view, context) => {
            viewResult = view
          }
        }
        await checkLandBoundary.default[1].handler(request, h)
        expect(viewResult).toBe(constants.routes.REGISTER_LAND_TASK_LIST)
      })
    })
  })
})
