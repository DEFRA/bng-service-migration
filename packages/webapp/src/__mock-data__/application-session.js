/*
 * CDP Migration
 * Changes: moved from src/__mocks__
 */

import Session from '../__test-helpers__/session.js'
import testApplication from './test-application.js'

const applicationSession = () => {
  const session = new Session()
  const application = JSON.parse(testApplication.dataString)
  Object.keys(application).forEach((item) => {
    session.set(item, application[item])
  })
  return session
}

export default applicationSession
