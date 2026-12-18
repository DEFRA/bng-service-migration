/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done; renamed
 *   test helpers to start with expect
 */

import { expectGetRequest, expectFileUpload } from '../helpers/server.js'
import { recreateContainers } from '@defra/bng-azure-storage-test-utils'
import constants from '../../../utils/constants.js'
const FORM_ELEMENT_NAME = 'planningDecisionNotice'
const url = constants.reusedRoutes.COMBINED_CASE_UPLOAD_PLANNING_DECISION_NOTICE

const mockDataPath = 'packages/webapp/src/__mock-data__/uploads/planning-decision-notice'

describe('Uplocad Planning Decision Notice tests', () => {
  describe('GET', () => {
    it(`should render the ${url.substring(1)} view `, async () => {
      await expectGetRequest({ url }, 200)
    })
  })

  describe('POST', () => {
    const baseConfig = {
      uploadType: 'planning-decision-notice',
      url,
      formName: FORM_ELEMENT_NAME
    }

    beforeEach(async () => {
      await recreateContainers()
      jest.clearAllMocks()
    })

    it('should upload planning decision notice file to cloud storage', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.headers = {
          referer: 'http://localhost:30000/combined-case/check-planning-decision-notice-file'
        }
        uploadConfig.hasError = false
        uploadConfig.filePath = `${mockDataPath}/planning-decision-notice.pdf`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.COMBINED_CASE
        }
        await expectFileUpload(uploadConfig)
      })
    })

    it('should upload planning decision notice file document less than 50MB', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.filePath = `${mockDataPath}/49MB.pdf`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.COMBINED_CASE
        }
        await expectFileUpload(uploadConfig)
      })
    })

    it('should not upload  planning decision notice file document more than 50MB', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/55MB.pdf`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.COMBINED_CASE
        }
        await expectFileUpload(uploadConfig)
      })
    })

    it('should not upload planning decision notice file document larger than the configured maximum', async () => {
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

    it('should not upload empty planning decision notice file', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/empty-planning-decision-notice.pdf`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.COMBINED_CASE
        }
        await expectFileUpload(uploadConfig)
      })
    })

    it('should not upload unsupported planning decision notice file document', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/wrong-extension.txt`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.COMBINED_CASE
        }
        await expectFileUpload(uploadConfig)
      })
    })

    it('should not upload nofile planning decision notice file', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.COMBINED_CASE
        }
        await expectFileUpload(uploadConfig, 200)
      })
    })

    it('should  upload planning decision notice file 50 MB file', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.filePath = `${mockDataPath}/50MB.pdf`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.COMBINED_CASE
        }
        await expectFileUpload(uploadConfig)
      })
    })
  })
})
