/*
 * CDP Migration
 * Changes: moved from src/__mocks__
 */

import Session from '../__test-helpers__/session.js'
import developerApplicationMock from './developer-application-data.js'

const developerApplicationSession = () => {
  const session = new Session()
  Object.keys(developerApplicationMock).forEach((item) => {
    session.set(item, developerApplicationMock[item])
  })
  return session
}

export default developerApplicationSession
