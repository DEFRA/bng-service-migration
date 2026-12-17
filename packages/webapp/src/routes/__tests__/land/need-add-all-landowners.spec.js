/*
 * CDP Migration
 * Changes: renamed test helpers to start with expect
 */

import { expectGetRequest, expectPostRequest } from '../helpers/server.js'
import constants from '../../../utils/constants.js'
const url = constants.routes.NEED_ADD_ALL_LANDOWNERS

describe(url, () => {
  describe('GET', () => {
    it(`should render the ${url.substring(1)} view`, async () => {
      await expectGetRequest({
        headers: {
          referer: constants.routes.NEED_ADD_ALL_LANDOWNERS
        },
        url
      })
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
    it('Should continue journey if Continue button clicked', async () => {
      const res = await expectPostRequest(postOptions)
      expect(res.headers.location).toEqual('/land/landowner-individual-organisation')
    })
  })
})
