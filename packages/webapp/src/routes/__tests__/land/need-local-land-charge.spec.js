/*
 * CDP Migration
 * Changes: renamed test helpers to start with expect
 */

import { expectGetRequest } from '../helpers/server.js'
import constants from '../../../utils/constants.js'
const url = constants.routes.NEED_LOCAL_LAND_CHARGE

describe(url, () => {
  describe('GET', () => {
    it(`should render the ${url.substring(1)} view`, async () => {
      await expectGetRequest({ url })
    })
  })
})
