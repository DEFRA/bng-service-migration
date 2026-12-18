/*
 * CDP Migration
 * Changes: renamed test helpers to start with expect
 */

import { expectGetRequest } from '../helpers/server.js'
import constants from '../../../utils/constants.js'
const url = constants.routes.TEST_DEVELOPER_SEED_DATA

describe(url, () => {
  describe('GET', () => {
    it(`should render the ${url.substring(1)} view`, async () => {
      const response = await expectGetRequest({ url })
      expect(response.request.yar.get(constants.redisKeys.DEVELOPER_FULL_NAME)).toEqual('Test Name')
      expect(response.request.yar.get(constants.redisKeys.DEVELOPER_EMAIL_VALUE)).toEqual('test@test.com')
    })
  })
})
