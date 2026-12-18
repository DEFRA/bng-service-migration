/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done; renamed
 *   test helpers to start with expect
 */

import { expectGetRequest, expectPostRequest } from '../helpers/server.js'
import credisPurchaseOrder from '../../credits-purchase/check-purchase-order.js'
import Session from '../../../__test-helpers__/session.js'
import creditsPurchaseConstants from '../../../utils/credits-purchase-constants.js'

const url = creditsPurchaseConstants.routes.CREDITS_PURCHASE_CHECK_PURCHASE_ORDER
const postHandler = credisPurchaseOrder[1].handler

describe(url, () => {
  describe('GET', () => {
    it(`should render the ${url} view`, async () => {
      await expectGetRequest({ url })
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

    it('should store option value if any option is selected', async () => {
      const purchaseOrderNumber = 'Test123'
      const payload = { purchaseOrderUsed: 'yes', purchaseOrderNumber }
      await expectPurchaseOrderAccepted(payload)
    })

    it('should display an error if no one option is selected', async () => {
      postOptions.payload = { purchaseOrderUsed: undefined, purchaseOrderNumber: undefined }
      const res = await expectPostRequest(postOptions, 200)
      expect(res.payload).toContain('Select yes if you will be using a purchase order')
    })

    it('should display an error if option `Yes` is selected and purchase order number is blank', async () => {
      postOptions.payload = { purchaseOrderUsed: 'yes', purchaseOrderNumber: undefined }
      const res = await expectPostRequest(postOptions, 200)
      expect(res.payload).toContain('Enter a purchase order number')
    })

    it('should navigate to next page if option `No` is selected', async () => {
      const payload = { purchaseOrderUsed: 'no', purchaseOrderNumber: undefined }
      await expectPurchaseOrderAccepted(payload)
    })
  })
})

const expectPurchaseOrderAccepted = payload => jest.isolateModulesAsync(async () => {
  const session = new Session()
  session.set(creditsPurchaseConstants.redisKeys.CREDITS_PURCHASE_PURCHASE_ORDER_NUMBER, payload.purchaseOrderNumber)
  let viewArgs = ''
  let redirectArgs = ''
  const h = {
    view: (...args) => {
      viewArgs = args
    },
    redirect: (...args) => {
      redirectArgs = args
    }
  }

  await postHandler({ payload, yar: session }, h)
  expect(viewArgs).toEqual('')
  expect(redirectArgs[0]).toEqual(creditsPurchaseConstants.routes.CREDITS_PURCHASE_TASK_LIST)
})
