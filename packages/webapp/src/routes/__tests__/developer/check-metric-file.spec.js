/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done; removed
 *   a space from the end of a test name; renamed test helpers to start with
 *   expect
 */

import constants from '../../../utils/constants.js'
import { expectGetRequest, expectPostRequest } from '../helpers/server.js'

const url = '/developer/check-metric-file'
const mockDataPath = 'packages/webapp/src/__mock-data__/uploads/metric-file'
const mockFileLocation = `${mockDataPath}/metric-file.xlsx`

describe(url, () => {
  describe('GET', () => {
    let viewResult, contextResult
    const redisMap = new Map()
    it(`should render the ${url.substring(1)} view`, async () => {
      const checkMetricFile = require('../../developer/check-metric-file.js')
      redisMap.set(constants.redisKeys.DEVELOPER_METRIC_LOCATION, mockFileLocation)
      const request = {
        yar: redisMap
      }
      const h = {
        view: (view, context) => {
          viewResult = view
          contextResult = context
        }
      }
      await checkMetricFile.default[0].handler(request, h)
      expect(viewResult).toEqual(constants.views.DEVELOPER_CHECK_UPLOAD_METRIC)
      expect(contextResult.filename).toEqual('metric-file.xlsx')
    })

    it('should redirect to the landowner journey task list if a landowner journey is in progress', async () => {
      const redisMap = new Map()
      redisMap.set(constants.redisKeys.APPLICATION_TYPE, constants.applicationTypes.REGISTRATION)
      const response = await expectGetRequest({ url }, 302, Object.fromEntries(redisMap))
      expect(response.headers.location).toEqual(constants.routes.REGISTER_LAND_TASK_LIST)
    })

    it(`should render the ${url.substring(1)} without file info`, async () => {
      const checkMetricFile = require('../../developer/check-metric-file.js')
      redisMap.set(constants.redisKeys.DEVELOPER_METRIC_LOCATION, null)
      const request = {
        yar: redisMap
      }
      const h = {
        view: (view, context) => {
          viewResult = view
          contextResult = context
        }
      }
      await checkMetricFile.default[0].handler(request, h)
      expect(viewResult).toEqual(constants.views.DEVELOPER_CHECK_UPLOAD_METRIC)
      expect(contextResult.filename).toEqual('')
    })
  })

  describe('POST', () => {
    jest.mock('@defra/bng-connectors-lib')
    let redisMap, postOptions
    beforeEach(() => {
      redisMap = new Map()
      postOptions = {
        url,
        payload: {}
      }
    })

    it('should allow an alternative metric file to be uploaded', async () => {
      await jest.isolateModulesAsync(async () => {
        let viewResult
        const checkMetricFile = require('../../developer/check-metric-file.js')
        redisMap.set(constants.redisKeys.DEVELOPER_METRIC_LOCATION, mockFileLocation)
        postOptions.payload.checkUploadMetric = constants.confirmLandBoundaryOptions.NO
        const request = {
          yar: redisMap,
          payload: {
            checkUploadMetric: constants.confirmLandBoundaryOptions.NO
          }
        }
        const h = {
          redirect: (view) => {
            viewResult = view
          },
          view: (view) => {
            viewResult = view
          }
        }
        await checkMetricFile.default[1].handler(request, h)

        expect(viewResult).toEqual(constants.routes.DEVELOPER_BNG_NUMBER)
      })
    })

    it('should allow confirmation that the correct metric file has been uploaded', async () => {
      postOptions.payload.checkUploadMetric = constants.confirmLandBoundaryOptions.YES
      await expectPostRequest(postOptions)
    })
    it('should detect an invalid response from user', async () => {
      postOptions.payload.checkUploadMetric = 'invalid'
      await expectPostRequest(postOptions, 500)
    })
  })
})
