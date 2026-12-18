/*
 * CDP Migration
 * Changes: renamed test helpers to start with expect
 */

import { expectGetRequest } from '../../routes/__tests__/helpers/server.js'
import constants from '../../utils/constants.js'
import testApplication from '../../__mock-data__/test-application.js'

describe('on-pre-handler', () => {
  it('Should get public assets and not block if wrong journey', async () => {
    const application = JSON.parse(testApplication.dataString)
    application[constants.redisKeys.APPLICATION_TYPE] = constants.applicationTypes.REGISTRATION
    await expectGetRequest({ url: '/public/robots.txt' }, 200, application)
  })
  it('Should redirect to registration task list if on wrong journey', async () => {
    const application = JSON.parse(testApplication.dataString)
    application[constants.redisKeys.APPLICATION_TYPE] = constants.applicationTypes.REGISTRATION
    const response = await expectGetRequest({ url: constants.routes.DEVELOPER_UPLOAD_METRIC }, 302, application)
    expect(response.headers.location).toEqual(constants.routes.REGISTER_LAND_TASK_LIST)
  })
  it('Should redirect to developer task list if on wrong journey', async () => {
    const application = JSON.parse(testApplication.dataString)
    application[constants.redisKeys.APPLICATION_TYPE] = constants.applicationTypes.ALLOCATION
    const response = await expectGetRequest({ url: constants.routes.UPLOAD_METRIC }, 302, application)
    expect(response.headers.location).toEqual(constants.routes.DEVELOPER_TASKLIST)
  })
})
