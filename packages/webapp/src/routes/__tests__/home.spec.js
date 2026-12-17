/*
 * CDP Migration
 * Changes: renamed test helpers to start with expect
 */

import { expectGetRequest } from './helpers/server.js'
const url = '/'

describe(url, () => {
  describe('GET', () => {
    it(`should render the ${url.substring(1)} view`, async () => {
      await expectGetRequest({ url }, 302)
    })
  })
})
