/*
 * CDP Migration
 * Changes: renamed test helpers to start with expect
 */

import { expectGetRequest } from '../helpers/server.js'
import constants from '../../../utils/credits-purchase-constants.js'
import mainConstants from '../../../utils/constants.js'
const url = mainConstants.routes.TEST_CREDITS_PURCHASE_DATA

describe(url, () => {
  describe('GET', () => {
    it(`should render the ${url.substring(1)} view`, async () => {
      const response = await expectGetRequest({ url })
      expect(response.request.yar.get(constants.redisKeys.ESTIMATOR_CREDITS_CALCULATION)).toEqual(null)
    })
  })
})
