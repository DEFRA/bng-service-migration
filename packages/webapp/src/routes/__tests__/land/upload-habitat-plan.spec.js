/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done; renamed
 *   test helpers to start with expect
 */

import { expectGetRequest, expectFileUpload } from '../helpers/server.js'
import * as azureStorage from '../../../utils/azure-storage.js'
import { recreateContainers } from '@defra/bng-azure-storage-test-utils'
import constants from '../../../utils/constants.js'
const HABITAT_PLAN_FORM_ELEMENT_NAME = 'habitatPlan'
const url = constants.routes.UPLOAD_HABITAT_PLAN

const mockDataPath = 'packages/webapp/src/__mock-data__/uploads/habitat-plan'

describe('Habitat Plan upload controller tests', () => {
  describe('GET', () => {
    it(`should render the ${url.substring(1)} view`, async () => {
      await expectGetRequest({ url })
    })
  })

  describe('POST', () => {
    const baseConfig = {
      uploadType: 'habitat-plan',
      url,
      formName: HABITAT_PLAN_FORM_ELEMENT_NAME
    }

    beforeEach(async () => {
      await recreateContainers()
    })

    it('should upload habitat plan document to cloud storage and delete previous upload', async () => {
      await jest.isolateModulesAsync(async () => {
        const spy = jest.spyOn(azureStorage, 'deleteBlobFromContainersWithCheck')
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.headers = {
          referer: `http://localhost:3000${url}`
        }
        uploadConfig.hasError = false
        uploadConfig.filePath = `${mockDataPath}/habitat-plan.pdf`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        await expectFileUpload(uploadConfig)
        expect(spy).toHaveBeenCalledTimes(1)
      })
    })

    it('should upload habitat plan document less than 50MB', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.filePath = `${mockDataPath}/49MB.pdf`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        await expectFileUpload(uploadConfig)
      })
    })

    it('should not upload habitat plan document more than 50MB', async () => {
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

    it('should not upload habitat plan document larger than the configured maximum', async () => {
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

    it('should not upload empty habitat plan', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.filePath = `${mockDataPath}/empty-habitat-plan.pdf`
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain('The selected file is empty')
      })
    })

    it('should not upload unsupported habitat plan type', async () => {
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

    it('should not upload no file habitat plan', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.hasError = true
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        const res = await expectFileUpload(uploadConfig)
        expect(res.payload).toContain('There is a problem')
        expect(res.payload).toContain('Select a habitat management and monitoring plan')
      })
    })

    it('should upload habitat plan document 50 MB file', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.filePath = `${mockDataPath}/50MB.pdf`
        uploadConfig.headers = {
          referer: 'http://localhost:30000/land/check-habitat-plan-file'
        }
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        await expectFileUpload(uploadConfig)
      })
    })

    it('should upload habitat plan document 49 MB file when coming from a referer', async () => {
      await jest.isolateModulesAsync(async () => {
        const uploadConfig = Object.assign({}, baseConfig)
        uploadConfig.filePath = `${mockDataPath}/49MB.pdf`
        uploadConfig.headers = {
          referer: 'http://localhost:30000/land/check-habitat-plan-file'
        }
        uploadConfig.sessionData = {
          [constants.redisKeys.APPLICATION_TYPE]: constants.applicationTypes.REGISTRATION
        }
        await expectFileUpload(uploadConfig)
      })
    })
  })
})
