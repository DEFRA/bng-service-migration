/*
 * CDP Migration
 * Changes: renamed test helpers to start with expect
 */

import creditsPurchaseConstants from '../../../utils/credits-purchase-constants.js'
import { expectGetRequest } from '../helpers/server.js'

const url = creditsPurchaseConstants.routes.CREDITS_PURCHASE_DEFRA_ACCOUNT_NOT_LINKED

describe(url, () => {
  describe('GET', () => {
    it(`should render the ${creditsPurchaseConstants.views.CREDITS_PURCHASE_DEFRA_ACCOUNT_NOT_LINKED} view`, async () => {
      await expectGetRequest({ url })
    })
  })
})
