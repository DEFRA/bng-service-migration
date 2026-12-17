/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done; renamed
 *   test helpers to start with expect
 */

import { expectGetRequest, expectFileUpload } from '../helpers/server.js'
import { recreateContainers } from '@defra/bng-azure-storage-test-utils'
import constants from '../../../utils/constants.js'
import * as azureStorage from '../../../utils/azure-storage.js'
const LOCAL_LAND_CHARGE_FORM_ELEMENT_NAME = 'localLandCharge'
const url = constants.reusedRoutes.COMBINED_CASE_UPLOAD_LOCAL_LAND_CHARGE

const mockDataPath = 'packages/webapp/src/__mock-data__/uploads/local-land-charge'

describe('Local Land Charge upload controller tests', () => {
  describe('GET', () => {
    it(`should render the ${url.substring(1)} view`, async () => {
      await expectGetRequest({ url })
    })
  })

  describe('POST', () => {
    const mockLocalLandCharge = [
      {
        location: 'mockUserId/mockUploadType/mockFilename',
        mapConfig: {}
      }
    ]
    const baseConfig = {
      uploadType: 'local-land-charge',
      url,
      formName: LOCAL_LAND_CHARGE_FORM_ELEMENT_NAME,
      eventData: mockLocalLandCharge
    }

    beforeEach(async () => {
      await recreateContainers()
    })

    it('should upload local land charge document to cloud storage', async () => {
      await jest.isolateModulesAsync(async () => {
        const spy = jest.spyOn(azureStorage, 'deleteBlobFromContainersWithCheck')
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = false
        uploadConfig.filePath = `${mockDataPath}/local-land-charge.pdf`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.COMBINED_CASE
        }
        baseConfig.referer = `'http://localhost:30000${url}`
        await expectFileUpload(uploadConfig)
        expect(spy).toHaveBeenCalledTimes(1)
      })
    })

    it('should upload local land charge document to cloud storage with referer', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = false
        uploadConfig.filePath = `${mockDataPath}/local-land-charge.pdf`
        baseConfig.headers = {
          referer: `'http://localhost:30000${url}`
        }
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.COMBINED_CASE
        }
        await expectFileUpload(uploadConfig)
      })
    })

    it('should upload local land charge document less than 50MB', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.filePath = `${mockDataPath}/49MB.pdf`
        baseConfig.referer = `'http://localhost:30000${url}`
        uploadConfig.headers = {
          referer: 'http://localhost:30000/combined-case/check-local-land-charge-file'
        }
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.COMBINED_CASE
        }
        await expectFileUpload(uploadConfig)
      })
    })

    it('should not upload local charge document more than 50MB', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/55MB.pdf`
        baseConfig.referer = `'http://localhost:30000${url}`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.COMBINED_CASE
        }
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain('The selected file must not be larger than 50MB')
      })
    })

    it('should not upload local land charge document larger than the configured maximum', async () => {
      await jest.isolateModulesAsync(async () => {
        process.env.MAX_GEOSPATIAL_LAND_BOUNDARY_UPLOAD_MB = 49
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/50MB.pdf`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.COMBINED_CASE
        }
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain(`The selected file must not be larger than ${process.env.MAX_GEOSPATIAL_LAND_BOUNDARY_UPLOAD_MB}MB`)
      })
    })

    it('should not upload empty local charge', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/empty-local-land-charge.pdf`
        baseConfig.referer = `'http://localhost:30000${url}`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.COMBINED_CASE
        }
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain('The selected file is empty')
      })
    })

    it('should not upload unsupported local land charge type', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/wrong-extension.txt`
        baseConfig.referer = `'http://localhost:30000${url}`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.COMBINED_CASE
        }
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain('The selected file must be a DOC, DOCX or PDF')
      })
    })

    it('should not upload nofile local land charge', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        baseConfig.referer = `'http://localhost:30000${url}`
        uploadConfig.hasError = true
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.COMBINED_CASE
        }
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain('Select a local land charge search certificate file')
      })
    })

    it('should upload local land charge document 50 MB file', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.filePath = `${mockDataPath}/50MB.pdf`
        uploadConfig.headers = {
          referer: 'http://localhost:30000/combined-case/check-local-land-charge-file'
        }
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.COMBINED_CASE
        }
        await expectFileUpload(uploadConfig)
      })
    })

    it('should upload local land charge document 49 MB file when coming from a referer', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.filePath = `${mockDataPath}/49MB.pdf`
        uploadConfig.headers = {
          referer: 'http://localhost:30000/combined-case/check-local-land-charge-file'
        }
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.COMBINED_CASE
        }
        await expectFileUpload(uploadConfig)
      })
    })
  })
})
