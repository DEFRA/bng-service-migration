/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done; removed
 *   a space from the end of a test name; renamed test helpers to start with
 *   expect
 */

import Session from '../../../__test-helpers__/session.js'
import constants from '../../../utils/constants.js'
import { expectGetRequest, expectPostRequest } from '../helpers/server.js'
import checkLandBoundaryFile from '../../land/check-land-boundary-file.js'
import * as azureStorage from '../../../utils/azure-storage.js'
const url = constants.routes.CHECK_LAND_BOUNDARY
const combinedCaseUrl = constants.reusedRoutes.COMBINED_CASE_CHECK_LAND_BOUNDARY
jest.mock('../../../utils/azure-storage.js')

describe(url, () => {
  describe('GET', () => {
    it(`should render the ${url.substring(1)} view`, async () => {
      await expectGetRequest({ url })
    })
    it(`should render the ${combinedCaseUrl.substring(1)} view`, async () => {
      await expectGetRequest({ url: combinedCaseUrl })
    })
  })

  describe('POST', () => {
    let postOptions
    const sessionData = {}
    beforeAll(async () => {
      sessionData[constants.redisKeys.APPLICATION_TYPE] = constants.applicationTypes.REGISTRATION
    })
    beforeEach(() => {
      postOptions = {
        url,
        payload: {}
      }
    })
    it('should allow confirmation that the correct land boundary file has been uploaded', async () => {
      postOptions.payload.checkLandBoundary = constants.confirmLandBoundaryOptions.YES
      await expectPostRequest(postOptions, 302, sessionData)
    })

    it('should allow an alternative land boundary file to be uploaded', async () => {
      const spy = jest.spyOn(azureStorage, 'deleteBlobFromContainers')
      postOptions.payload.checkLandBoundary = constants.confirmLandBoundaryOptions.NO
      const response = await expectPostRequest(postOptions, 302, sessionData)
      expect(response.headers.location).toBe(constants.routes.UPLOAD_LAND_BOUNDARY)
      expect(spy).toHaveBeenCalledTimes(0)
    })

    it('should detect an invalid response from user', async () => {
      await expectPostRequest(postOptions, 500, sessionData)
    })
    it('Ensure page uses referer if is set on post and grid reference is present', async () => {
      await jest.isolateModulesAsync(async () => {
        const postHandler = checkLandBoundaryFile[1].handler
        const session = new Session()
        session.set(constants.redisKeys.REFERER, constants.routes.CHECK_AND_SUBMIT)
        session.set(constants.redisKeys.LAND_BOUNDARY_GRID_REFERENCE, 'ST123456')
        session.set(constants.redisKeys.APPLICATION_TYPE, constants.applicationTypes.REGISTRATION)
        const payload = {
          checkLandBoundary: 'yes'
        }
        let viewArgs = ''
        let redirectArgs = ''
        const h = {
          view: (...args) => {
            viewArgs = args
          },
          redirect: (...args) => {
            redirectArgs = args
          }
        }

        await postHandler({ payload, yar: session, path: checkLandBoundaryFile[1].path }, h)
        expect(viewArgs).toEqual('')
        expect(redirectArgs[0]).toEqual(constants.routes.CHECK_AND_SUBMIT)
      })
    })
    it('Ensure page doesn\'t use referer if grid reference is missing', async () => {
      await jest.isolateModulesAsync(async () => {
        const postHandler = checkLandBoundaryFile[1].handler
        const session = new Session()
        session.set(constants.redisKeys.REFERER, constants.routes.CHECK_AND_SUBMIT)
        session.set(constants.redisKeys.APPLICATION_TYPE, constants.applicationTypes.REGISTRATION)
        const payload = {
          checkLandBoundary: 'yes'
        }
        let viewArgs = ''
        let redirectArgs = ''
        const h = {
          view: (...args) => {
            viewArgs = args
          },
          redirect: (...args) => {
            redirectArgs = args
          }
        }

        await postHandler({ payload, yar: session, path: checkLandBoundaryFile[1].path }, h)
        expect(viewArgs).toEqual('')
        expect(redirectArgs[0]).toEqual(constants.routes.ADD_GRID_REFERENCE)
      })
    })
  })
})
