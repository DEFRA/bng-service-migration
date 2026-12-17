/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done; skipped
 *   offsite totals test checks the file is accepted; removed an upload type
 *   setting that did nothing; renamed test helpers to start with expect
 */

import { expectGetRequest, expectPostRequest, expectFileUpload } from '../helpers/server.js'
import { recreateContainers } from '@defra/bng-azure-storage-test-utils'
import constants from '../../../utils/constants'
import * as azureStorage from '../../../utils/azure-storage.js'

const UPLOAD_METRIC_FORM_ELEMENT_NAME = 'uploadMetric'
const url = constants.routes.DEVELOPER_UPLOAD_METRIC
const mockDataPath = 'packages/webapp/src/__mock-data__/uploads/metric-file'
const metricFiles = [
  `${mockDataPath}/metric-file-4.1.xlsm`,
  `${mockDataPath}/metric-file-4.1-feb24.xlsm`
]

describe('Metric file upload controller tests', () => {
  describe('GET', () => {
    it(`should render the ${url.substring(1)} view`, async () => {
      await expectGetRequest({ url })
    })
  })

  describe('POST', () => {
    const getBaseConfig = () => ({
      uploadType: constants.uploadTypes.DEVELOPER_METRIC_UPLOAD_TYPE,
      url,
      formName: UPLOAD_METRIC_FORM_ELEMENT_NAME,
      postProcess: {
        metricData: {
          d2: [{ 'Off-site reference': 'AZ12208461' }],
          e2: [],
          validation: {
            isSupportedVersion: true,
            isOffsiteDataPresent: true,
            areOffsiteTotalsCorrect: true,
            isDraftVersion: false
          }
        }
      },
      sessionData: {}
    })

    beforeEach(async () => {
      await recreateContainers()
    })

    metricFiles.forEach(file => {
      it(`should display error if off-site reference is not matching for ${file}`, async () => {
        await jest.isolateModulesAsync(async () => {
          const uploadConfig = getBaseConfig()
          uploadConfig.filePath = file
          uploadConfig.hasError = true
          uploadConfig.sessionData[`${constants.redisKeys.BIODIVERSITY_NET_GAIN_NUMBER}`] = 'AZ000001'
          uploadConfig.sessionData[constants.redisKeys.APPLICATION_TYPE] = constants.applicationTypes.ALLOCATION
          const res = await expectFileUpload(uploadConfig)
          expect(res.result).toContain('The uploaded metric does not contain the off-site reference entered.')
        })
      })
    })

    metricFiles.forEach(file => {
      it(`should upload metric file to cloud storage and allow a journey to proceed if the persistence of journey data fails for ${file}`, async () => {
        await jest.isolateModulesAsync(async () => {
          jest.resetAllMocks()
          jest.mock('../../../utils/http.js')
          const http = require('../../../utils/http.js')
          // Ensure the call to persist journey data fails.
          http.postJson = jest.fn().mockImplementation(() => {
            return Promise.reject(new Error('Error'))
          })
          const uploadConfig = getBaseConfig()
          uploadConfig.filePath = file
          uploadConfig.sessionData[`${constants.redisKeys.BIODIVERSITY_NET_GAIN_NUMBER}`] = 'AZ12208461'
          uploadConfig.sessionData[`${constants.redisKeys.CONTACT_ID}`] = 'mock contact ID'
          uploadConfig.sessionData[`${constants.redisKeys.APPLICATION_TYPE}`] = constants.applicationTypes.ALLOCATION
          uploadConfig.sessionData[`${constants.redisKeys.DEVELOPER_APP_REFERENCE}`] = 'mock developer app reference'
          await expectFileUpload(uploadConfig)
        })
      })
    })

    metricFiles.forEach(file => {
      it(`should upload metric ${file} document less than 50MB`, async () => {
        await jest.isolateModulesAsync(async () => {
          const uploadConfig = getBaseConfig()
          uploadConfig.filePath = file
          uploadConfig.sessionData[`${constants.redisKeys.BIODIVERSITY_NET_GAIN_NUMBER}`] = 'AZ12208461'
          await expectFileUpload(uploadConfig)
        })
      })
    })

    it('should not upload unsupported metric file', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = getBaseConfig()
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/wrong-extension.txt`
        const res = await expectFileUpload(uploadConfig)
        expect(res.result).toContain('There is a problem')
        expect(res.result).toContain('The selected file must be an XLSM or XLSX')
      })
    })

    it('should not upload no selected file metric', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = getBaseConfig()
        uploadConfig.hasError = true
        const res = await expectFileUpload(uploadConfig)
        expect(res.result).toContain('There is a problem')
        expect(res.result).toContain('Select a statutory biodiversity metric')
      })
    })

    it('should not upload empty metric file', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = getBaseConfig()
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/empty-metric-file.xlsx`
        const res = await expectFileUpload(uploadConfig)
        expect(res.result).toContain('There is a problem')
        expect(res.result).toContain('The selected file is empty')
      })
    })

    it('should not upload metric file more than 50MB', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = getBaseConfig()
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/big-metric.xlsx`
        const res = await expectFileUpload(uploadConfig)
        expect(res.result).toContain('There is a problem')
        expect(res.result).toContain(`The selected file must not be larger than ${process.env.MAX_METRIC_UPLOAD_MB}MB`)
      })
    })

    it('should not upload a landowner metric larger than the configured maximum', async () => {
      await jest.isolateModulesAsync(async () => {
        process.env.MAX_METRIC_UPLOAD_MB = 49
        const uploadConfig = getBaseConfig()
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/50MB.xlsx`
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain(`The selected file must not be larger than ${process.env.MAX_METRIC_UPLOAD_MB}MB`)
      })
    })

    it('should cause an internal server error response when upload processing fails', async () => {
      await jest.isolateModulesAsync(async () => {
        const config = getBaseConfig()
        config.filePath = `${mockDataPath}/metric-file.xlsx`
        config.generateHandleEventsError = true
        config.hasError = true
        const response = await expectFileUpload(config)
        expect(response.payload).toContain('The selected file could not be uploaded - try again')
      })
    })

    it('should return error if valid spreadsheet is not a valid metric', async () => {
      await jest.isolateModulesAsync(async () => {
        jest.mock('../../../utils/azure-storage.js')
        const spy = jest.spyOn(azureStorage, 'deleteBlobFromContainers')
        const config = getBaseConfig()
        config.filePath = `${mockDataPath}/not-metric-file.xlsx`
        config.hasError = true
        config.postProcess.errorMessage = constants.uploadErrors.notValidMetric
        const response = await expectFileUpload(config)
        expect(response.result).toContain('The selected file is not a valid Metric')
        expect(spy).toHaveBeenCalledTimes(1)
      })
    })

    it('should return validation error message if not v4.1 metric', async () => {
      await jest.isolateModulesAsync(async () => {
        jest.mock('../../../utils/azure-storage.js')
        const spy = jest.spyOn(azureStorage, 'deleteBlobFromContainers')
        const config = getBaseConfig()
        config.filePath = `${mockDataPath}/metric-file.xlsx`
        config.hasError = true
        config.postProcess.metricData.validation = {
          isSupportedVersion: false,
          isOffsiteDataPresent: false,
          areOffsiteTotalsCorrect: false
        }
        const response = await expectFileUpload(config)
        expect(response.result).toContain('The selected file must use the statutory biodiversity metric')
        expect(spy).toHaveBeenCalledTimes(1)
      })
    })

    it('should show error message if fails isOffSiteDataPresent', async () => {
      await jest.isolateModulesAsync(async () => {
        jest.mock('../../../utils/azure-storage.js')
        const config = getBaseConfig()
        config.filePath = `${mockDataPath}/metric-file.xlsx`
        config.hasError = true
        config.postProcess.metricData.validation = {
          isSupportedVersion: true,
          isOffsiteDataPresent: false,
          areOffsiteTotalsCorrect: false
        }
        const response = await expectFileUpload(config)
        expect(response.result).toContain('The selected file does not have enough data')
      })
    })
    it('should return validation error message if fails isDraftVersion', async () => {
      await jest.isolateModulesAsync(async () => {
        jest.mock('../../../utils/azure-storage.js')
        const spy = jest.spyOn(azureStorage, 'deleteBlobFromContainers')
        const config = getBaseConfig()
        config.filePath = `${mockDataPath}/metric-4.1-draft.xlsm`
        config.hasError = true
        config.postProcess.metricData.validation = {
          isSupportedVersion: true,
          isOffsiteDataPresent: true,
          areOffsiteTotalsCorrect: true,
          isDraftVersion: true
        }
        const response = await expectFileUpload(config)
        expect(response.result).toContain('The selected file must not be a draft version')
        expect(spy).toHaveBeenCalledTimes(1)
      })
    })
    // BNGP-4219 METRIC Validation: Suppress total area calculations
    it('should accept a metric that fails areOffsiteTotalsCorrect', async () => {
      await jest.isolateModulesAsync(async () => {
        jest.mock('../../../utils/azure-storage.js')
        const spy = jest.spyOn(azureStorage, 'deleteBlobFromContainers')
        const config = getBaseConfig()
        config.filePath = `${mockDataPath}/metric-file.xlsx`
        config.hasError = false
        config.postProcess.metricData.validation = {
          isSupportedVersion: true,
          isOffsiteDataPresent: true,
          areOffsiteTotalsCorrect: false,
          isDraftVersion: false
        }
        config.sessionData[`${constants.redisKeys.BIODIVERSITY_NET_GAIN_NUMBER}`] = 'AZ12208461'
        const response = await expectFileUpload(config)
        expect(response.headers.location).toEqual(constants.routes.DEVELOPER_CHECK_UPLOAD_METRIC)
        expect(spy).not.toHaveBeenCalled()
      })
    })

    it('should display expected error details when an upload fails due to a timeout', async () => {
      await jest.isolateModulesAsync(async () => {
        const config = getBaseConfig()
        config.filePath = `${mockDataPath}/metric-file.xlsx`
        config.generateUploadTimeoutError = true
        config.hasError = true
        const res = await expectFileUpload(config)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain(constants.uploadErrors.uploadFailure)
      })
    })

    it('should handle failAction of upload route', async () => {
      const expectedStatuCode = 415
      const res = await expectPostRequest({ url, payload: { parse: true } }, expectedStatuCode)
      expect(res.statusCode).toEqual(expectedStatuCode)
    })
  })
})
