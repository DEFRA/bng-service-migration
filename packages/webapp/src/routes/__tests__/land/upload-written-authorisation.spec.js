/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done; renamed
 *   test helpers to start with expect
 */

import { expectGetRequest, expectFileUpload } from '../helpers/server.js'
import { recreateContainers } from '@defra/bng-azure-storage-test-utils'
import constants from '../../../utils/constants'
import * as azureStorage from '../../../utils/azure-storage.js'
const FORM_ELEMENT_NAME = 'writtenAuthorisation'
const url = constants.routes.UPLOAD_WRITTEN_AUTHORISATION

const mockDataPath = 'packages/webapp/src/__mock-data__/uploads/written-authorisation'
const sessionData = {}

describe('Proof of ownership upload controller tests', () => {
  beforeAll(async () => {
    sessionData[constants.redisKeys.APPLICATION_TYPE] = constants.applicationTypes.REGISTRATION
  })
  describe('GET', () => {
    it(`should render the ${url.substring(1)} view`, async () => {
      await expectGetRequest({ url })
    })
  })

  describe('POST', () => {
    const baseConfig = {
      uploadType: 'written-authorisation',
      url,
      formName: FORM_ELEMENT_NAME
    }

    beforeEach(async () => {
      await recreateContainers()
    })

    it('should upload written authorisation document to cloud storage', async () => {
      await jest.isolateModulesAsync(async () => {
        const spy = jest.spyOn(azureStorage, 'deleteBlobFromContainersWithCheck')
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.headers = {
          referer: 'http://localhost:30000/land/check-written-authorisation-file'
        }
        uploadConfig.hasError = false
        uploadConfig.filePath = `${mockDataPath}/written-authorisation.pdf`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        await expectFileUpload(uploadConfig)
        expect(spy).toHaveBeenCalledTimes(1)
      })
    })

    it('should upload written authorisation document less than 50MB', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.filePath = `${mockDataPath}/49MB.pdf`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        await expectFileUpload(uploadConfig)
      })
    })

    it('should not upload written authorisation document more than 50MB', async () => {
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

    it('should not upload written authorisation document larger than the configured maximum', async () => {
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

    it('should not upload empty written authorisation', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/empty-written-authorisation.pdf`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain('The selected file is empty')
      })
    })

    it('should not upload unsupported written authorisation document', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/wrong-extension.txt`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain('The selected file must be a DOC, DOCX or PDF')
      })
    })

    it('should not upload no file written authorisation file', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        const res = await expectFileUpload(uploadConfig, 200)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain('Select the written authorisation file')
      })
    })

    it('should not upload file with xss vulnerability', async () => {
      const mockDataPathGeneric = 'packages/webapp/src/__mock-data__/uploads/generic-files'
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPathGeneric}/<a onmouseover=alert(document.cookie)>resillion.doc`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
      })
    })

    it('should upload written authorisation document 50 MB file', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.filePath = `${mockDataPath}/50MB.pdf`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        await expectFileUpload(uploadConfig)
      })
    })
  })
})
