/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done; renamed
 *   test helpers to start with expect
 */

import { expectGetRequest, expectPostRequest, expectFileUpload } from '../helpers/server.js'
import constants from '../../../utils/constants.js'
import { recreateContainers } from '@defra/bng-azure-storage-test-utils'

const url = constants.routes.DEVELOPER_UPLOAD_CONSENT_TO_ALLOCATE_GAINS
const UPLOAD_CONSENT_FORM_ELEMENT_NAME = 'uploadWrittenConsentToAllocateGains'
const mockDataPath = 'packages/webapp/src/__mock-data__/uploads/consent-to-use-gain'
const azureStorage = require('../../../utils/azure-storage.js')
jest.mock('../../../utils/azure-storage.js')

describe(url, () => {
  describe('GET', () => {
    it(`should render the ${url.substring(1)} view`, async () => {
      await expectGetRequest({ url })
    })

    it(`should render the ${url.substring(1)} view with sub heading if needed`, async () => {
      const sessionData = {}
      sessionData[constants.redisKeys.DEVELOPER_IS_AGENT] = constants.APPLICANT_IS_AGENT.YES
      sessionData[constants.redisKeys.DEVELOPER_LANDOWNER_OR_LEASEHOLDER] = constants.DEVELOPER_IS_LANDOWNER_OR_LEASEHOLDER.NO
      const res = await expectGetRequest({ url }, 200, sessionData)
      expect(res.payload).toContain('Proof of permission 2 of 2')
    })
  })

  describe('POST', () => {
    const mockDevConsentData = [
      {
        location: 'mockUserId/mockUploadType/mockFilename'
      }
    ]
    const baseConfig = {
      uploadType: 'developer-upload-consent',
      url,
      formName: UPLOAD_CONSENT_FORM_ELEMENT_NAME,
      eventData: mockDevConsentData,
      containerName: 'customer-uploads'
    }

    beforeEach(async () => {
      await recreateContainers()
      azureStorage.uploadStreamAndAwaitScan = jest.fn().mockImplementation(() => {
        return {
          'Malware Scanning scan result': 'No threats found'
        }
      })
    })

    it('should upload a valid written consent to allocate off-site gains file to cloud storage', async () => {
      await jest.isolateModulesAsync(async () => {
        const config = Object.assign({}, baseConfig)
        config.filePath = `${mockDataPath}/sample.docx`
        config.hasError = false
        config.headers = {
          referer: 'http://localhost:3000/developer/upload-consent-to-allocate-gains'
        }
        const response = await expectFileUpload(config)
        expect(response.statusCode).toEqual(302)
      })
    })

    it('should display expected error details when an unsupported written consent to allocate off-site gains file type is uploaded', async () => {
      await jest.isolateModulesAsync(async () => {
        const config = Object.assign({}, baseConfig)
        config.filePath = `${mockDataPath}/invalid.txt`
        config.hasError = true
        const response = await expectFileUpload(config)
        expect(response.payload).toContain('There is a problem')
        expect(response.payload).toContain('The selected file must be a DOC, DOCX or PDF')
      })
    })

    it('should display expected error details when a written consent to allocate off-site gains file upload fails due to a timeout', async () => {
      await jest.isolateModulesAsync(async () => {
        const config = Object.assign({}, baseConfig)
        config.filePath = `${mockDataPath}/sample.docx`
        config.generateUploadTimeoutError = true
        const response = await expectFileUpload(config)
        expect(response.result).toBe('')
      })
    })

    it('should upload a written consent to allocate off-site gains file less than 50 MB', async () => {
      await jest.isolateModulesAsync(async () => {
        const config = Object.assign({}, baseConfig)
        config.filePath = `${mockDataPath}/49MB.pdf`
        config.hasError = false
        const response = await expectFileUpload(config)
        expect(response.statusCode).toEqual(302)
      })
    })

    it('should upload a written consent to allocate off-site gains file 50 MB file', async () => {
      await jest.isolateModulesAsync(async () => {
        const config = Object.assign({}, baseConfig)
        config.filePath = `${mockDataPath}/50MB.pdf`
        config.hasError = false
        const response = await expectFileUpload(config)
        expect(response.statusCode).toEqual(302)
      })
    })

    it('should not upload a written consent to allocate off-site gains file more than 50 MB', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/big-file.doc`
        const response = await expectFileUpload(uploadConfig)
        expect(response.payload).toContain('There is a problem')
        expect(response.payload).toContain('The selected file must not be larger than 50MB')
      })
    })

    it('should display an error message when no file data is uploaded', async () => {
      await jest.isolateModulesAsync(async () => {
        const config = Object.assign({}, baseConfig)
        config.hasError = true
        const response = await expectFileUpload(config)
        expect(response.payload).toContain('There is a problem')
        expect(response.payload).toContain('Select a written consent')
      })
    })

    it('should display an error when an empty written consent to allocate off-site gains file is uploaded', async () => {
      await jest.isolateModulesAsync(async () => {
        const config = Object.assign({}, baseConfig)
        config.filePath = `${mockDataPath}/empty-file.doc`
        config.generateInvalidFeatureCountError = true
        config.hasError = true
        const response = await expectFileUpload(config)
        expect(response.payload).toContain('There is a problem')
        expect(response.payload).toContain('The selected file is empty')
      })
    })

    it('should handle failAction post route', async () => {
      const expectedStatusCode = 415
      const res = await expectPostRequest({ url, payload: { parse: true } }, expectedStatusCode)
      expect(res.statusCode).toEqual(expectedStatusCode)
    })
  })
})
