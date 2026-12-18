/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done; renamed
 *   test helpers to start with expect
 */

import { expectGetRequest, expectFileUpload } from '../helpers/server.js'
import { recreateContainers } from '@defra/bng-azure-storage-test-utils'
import constants from '../../../utils/constants'
import * as azureStorage from '../../../utils/azure-storage.js'
const LAND_BOUNDARY_FORM_ELEMENT_NAME = 'landBoundary'
const url = constants.routes.UPLOAD_LAND_BOUNDARY

const mockDataPath = 'packages/webapp/src/__mock-data__/uploads/legal-agreements'

describe('Land boundary upload controller tests', () => {
  describe('GET', () => {
    it(`should render the ${url.substring(1)} view`, async () => {
      await expectGetRequest({ url })
    })
  })

  describe('POST', () => {
    const mockLegalAgreement = [
      {
        location: 'mockUserId/mockUploadType/mockFilename',
        mapConfig: {}
      }
    ]
    const baseConfig = {
      uploadType: 'land-boundary',
      url,
      formName: LAND_BOUNDARY_FORM_ELEMENT_NAME,
      eventData: mockLegalAgreement
    }

    beforeEach(async () => {
      await recreateContainers()
    })

    it('should upload land boundary document to cloud storage', async () => {
      await jest.isolateModulesAsync(async () => {
        jest.mock('../../../utils/azure-storage.js')
        const spy = jest.spyOn(azureStorage, 'deleteBlobFromContainersWithCheck')
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = false
        uploadConfig.filePath = `${mockDataPath}/legal-agreement.pdf`
        uploadConfig.headers = {
          referer: 'http://localhost:30000/land/ownership-proof-list'
        }
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        await expectFileUpload(uploadConfig)
        expect(spy).toHaveBeenCalledTimes(1)
      })
    })

    it('should upload land boundary document less than 50MB', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.filePath = `${mockDataPath}/49MB.pdf`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        await expectFileUpload(uploadConfig)
      })
    })

    it('should not upload land boundary document more than 50MB', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/55MB.pdf`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain('The selected file must not be larger than 50MB')
      })
    })

    it('should not upload land boundary document larger than the configured maximum', async () => {
      await jest.isolateModulesAsync(async () => {
        process.env.MAX_GEOSPATIAL_LAND_BOUNDARY_UPLOAD_MB = 49
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/50MB.pdf`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain(`The selected file must not be larger than ${process.env.MAX_GEOSPATIAL_LAND_BOUNDARY_UPLOAD_MB}MB`)
      })
    })

    it('should not upload empty land boundary', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/empty-legal-agreement.pdf`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain('The selected file is empty')
      })
    })

    it('should not upload unsupported land boundary', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/wrong-extension.txt`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain('The selected file must be a DOC, DOCX, JPG, PNG or PDF')
      })
    })

    it('should not upload nofile land boundary', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain('Select a file showing the land boundary')
      })
    })

    it('should upload land boundary document 50MB file', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.filePath = `${mockDataPath}/50MB.pdf`
        uploadConfig.headers = {
          referer: 'http://localhost:30000/land/check-land-boundary-details'
        }
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        await expectFileUpload(uploadConfig)
      })
    })
  })
})
