/*
 * CDP Migration
 * Changes: removed a repeated 'it' from the start of a test name; renamed test
 *   helpers to start with expect
 */

import { expectGetRequest } from '../helpers/server.js'
import { promises as fs } from 'fs'
import constants from '../../../utils/constants.js'
const url = constants.routes.DOWNLOAD_LAND_OWNERSHIP
const mockDataPath = 'packages/webapp/src/__mock-data__/uploads/legal-agreements'
jest.mock('@defra/bng-connectors-lib')

describe(url, () => {
  describe('GET', () => {
    it('should download the mocked landownership document from blobStorageConnector', async () => {
      const { blobStorageConnector } = require('@defra/bng-connectors-lib')
      // Mock the downloadToBufferIfExists function with file buffer
      blobStorageConnector.downloadToBufferIfExists.mockImplementation(async () => {
        const file = await fs.readFile(`${mockDataPath}/legal-agreement.pdf`)
        return new Promise((resolve) => {
          resolve(file)
        })
      })
      await expectGetRequest({ url })
    })
  })
})
