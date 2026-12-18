/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done; renamed
 *   test helpers to start with expect
 */

import { expectGetRequest, expectFileUpload } from '../helpers/server.js'
import { recreateContainers } from '@defra/bng-azure-storage-test-utils'
import constants from '../../../utils/constants'
const PROOF_OF_OWNERSHIP_FORM_ELEMENT_NAME = 'landOwnership'
const url = constants.routes.UPLOAD_LAND_OWNERSHIP

const mockDataPath = 'packages/webapp/src/__mock-data__/uploads/legal-agreements'

describe('Proof of ownership upload controller tests', () => {
  describe('GET', () => {
    it(`should render the ${url.substring(1)} view`, async () => {
      await expectGetRequest({ url })
    })
  })

  describe('POST', () => {
    const baseConfig = {
      uploadType: 'land-ownership',
      url,
      formName: PROOF_OF_OWNERSHIP_FORM_ELEMENT_NAME,
      sessionData: {
        [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
      }
    }

    beforeEach(async () => {
      await recreateContainers()
    })

    afterEach(() => {
      baseConfig.sessionData = {
        [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
      }
    })

    it('should upload land ownership document to cloud storage', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.headers = {
          referer: 'http://localhost:30000/land/ownership-proof-list'
        }
        uploadConfig.hasError = false
        uploadConfig.filePath = `${mockDataPath}/legal-agreement.pdf`
        uploadConfig.sessionData[`${constants.redisKeys.LAND_OWNERSHIP_PROOFS}`] = [{
          fileName: 'legal-agreement.pdf',
          fileLocation: '800376c7-8652-4906-8848-70a774578dfe/land-ownership/legal-agreement.pdf',
          fileSize: 0.01,
          fileType: 'application/pdf',
          id: '1'
        }]
        uploadConfig.sessionData[`${constants.redisKeys.TEMP_LAND_OWNERSHIP_PROOF}`] = [{
          fileName: 'file-1.doc',
          fileLocation: '800376c7-8652-4906-8848-70a774578dfe/land-ownership/file-1.doc',
          fileSize: 0.01,
          fileType: 'application/msword',
          id: '1',
          confirmed: false
        }]
        await expectFileUpload(uploadConfig)
      })
    })

    it('should upload land ownership document less than 50MB', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.filePath = `${mockDataPath}/49MB.pdf`
        await expectFileUpload(uploadConfig)
      })
    })

    it('should not upload land ownership document more than 50MB', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/55MB.pdf`
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain('The selected file must not be larger than 50MB')
      })
    })

    it('should not upload land ownership document larger than the configured maximum', async () => {
      await jest.isolateModulesAsync(async () => {
        process.env.MAX_GEOSPATIAL_LAND_BOUNDARY_UPLOAD_MB = 49
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/50MB.pdf`
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain(`The selected file must not be larger than ${process.env.MAX_GEOSPATIAL_LAND_BOUNDARY_UPLOAD_MB}MB`)
      })
    })

    it('should not upload empty land ownership', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/empty-legal-agreement.pdf`
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain('The selected file is empty')
      })
    })

    it('should not upload unsupported land ownership document', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/wrong-extension.txt`
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain('The selected file must be a DOC, DOCX or PDF')
      })
    })

    it('should not upload nofile land ownership file', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        const res = await expectFileUpload(uploadConfig, 200)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain('Select a proof of land ownership file')
      })
    })

    it('should upload land ownership document 50 MB file', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.filePath = `${mockDataPath}/50MB.pdf`
        await expectFileUpload(uploadConfig, 200)
      })
    })
  })
})
