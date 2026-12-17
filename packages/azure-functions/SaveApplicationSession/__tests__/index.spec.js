/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done
 */

import { randomUUID } from 'crypto'
import saveApplicationSession from '../index.mjs'
import { getContext } from '../../.jest/setup.js'

jest.mock('@defra/bng-connectors-lib')
jest.mock('../../Shared/db-queries.js')

const gainSiteReference = 'BNGREG-JDSJ3-A4LI9'
const creditReference = 'BNGCRD-TEST1-T3ST2'
describe('Save Application Session', () => {
  it('Should generate a registration reference and notification when notifications are enabled and a valid request\'s session is saved using a contact ID and application type', async () => {
    await jest.isolateModulesAsync(async () => {
      process.env.SEND_NOTIFICATION_WHEN_APPLICATION_SESSION_SAVED = 'true'
      const applicationSessionId = randomUUID()

      const req = {
        body: {
          'contact-id': 'mock-contact-id',
          'application-type': 'Registration',
          'application-reference': ''
        }
      }

      const expectedNotificationMessage = {
        id: applicationSessionId,
        notificationType: 'email'
      }

      const dbQueries = require('../../Shared/db-queries.js')
      dbQueries.createApplicationReference = jest.fn().mockImplementation(() => {
        return {
          rows: [
            {
              application_reference: gainSiteReference
            }
          ]
        }
      })
      dbQueries.saveApplicationSession = jest.fn().mockImplementation(() => {
        return {
          rows: [
            {
              application_session_id: applicationSessionId
            }
          ]
        }
      })
      dbQueries.getProjectNameByApplicationReference = jest.fn().mockImplementation(() => {
        return {
          rows: [
            {
              project_name: 'project 1'
            }
          ]
        }
      })
      await saveApplicationSession(getContext(), req)
      const context = getContext()
      expect(context.res.status).toEqual(200)
      expect(context.res.body).toEqual(`"${gainSiteReference}"`)
      expect(dbQueries.createApplicationReference.mock.calls).toHaveLength(1)
      expect(dbQueries.saveApplicationSession.mock.calls).toHaveLength(1)
      expect(context.bindings.savedApplicationSessionNotificationQueue).toStrictEqual(expectedNotificationMessage)
    })
  })
  it('Should generate a credit reference and notification when notifications are enabled and a valid request\'s session is saved using a contact ID and application type Credit Purchase', async () => {
    await jest.isolateModulesAsync(async () => {
      process.env.SEND_NOTIFICATION_WHEN_APPLICATION_SESSION_SAVED = 'true'
      const applicationSessionId = randomUUID()

      const req = {
        body: {
          'contact-id': 'mock-contact-id',
          'application-type': 'CreditsPurchase',
          'application-reference': ''
        }
      }

      const expectedNotificationMessage = {
        id: applicationSessionId,
        notificationType: 'email'
      }

      const dbQueries = require('../../Shared/db-queries.js')
      dbQueries.createCreditsAppReference = jest.fn().mockImplementation(() => {
        return {
          rows: [
            {
              application_reference: creditReference
            }
          ]
        }
      })
      dbQueries.saveApplicationSession = jest.fn().mockImplementation(() => {
        return {
          rows: [
            {
              application_session_id: applicationSessionId
            }
          ]
        }
      })
      dbQueries.getProjectNameByApplicationReference = jest.fn().mockImplementation(() => {
        return {
          rows: [
            {
              project_name: 'project 1'
            }
          ]
        }
      })
      await saveApplicationSession(getContext(), req)
      const context = getContext()
      expect(context.res.status).toEqual(200)
      expect(context.res.body).toEqual(`"${creditReference}"`)
      expect(dbQueries.createApplicationReference.mock.calls).toHaveLength(0)
      expect(dbQueries.createCreditsAppReference.mock.calls).toHaveLength(1)
      expect(dbQueries.saveApplicationSession.mock.calls).toHaveLength(1)
      expect(context.bindings.savedApplicationSessionNotificationQueue).toStrictEqual(expectedNotificationMessage)
    })
  })

  it('Should update a project name and notification when notifications are enabled and a valid request\'s session is saved using a contact ID and application type Credit Purchase', async () => {
    await jest.isolateModulesAsync(async () => {
      process.env.SEND_NOTIFICATION_WHEN_APPLICATION_SESSION_SAVED = 'true'
      const applicationSessionId = randomUUID()

      const req = {
        body: {
          'contact-id': 'mock-contact-id',
          'application-type': 'CreditsPurchase',
          'credits-purchase-application-reference': creditReference
        }
      }

      const expectedNotificationMessage = {
        id: applicationSessionId,
        notificationType: 'email'
      }

      const dbQueries = require('../../Shared/db-queries.js')

      dbQueries.saveApplicationSession = jest.fn().mockImplementation(() => {
        return {
          rows: [
            {
              application_session_id: applicationSessionId
            }
          ]
        }
      })
      dbQueries.getProjectNameByApplicationReference = jest.fn().mockImplementation(() => {
        return {
          rows: [
            {
              project_name: 'project 2'
            }
          ]
        }
      })
      await saveApplicationSession(getContext(), req)
      const context = getContext()
      expect(context.res.status).toEqual(200)
      expect(context.res.body).toEqual(`"${creditReference}"`)
      expect(dbQueries.createApplicationReference.mock.calls).toHaveLength(0)
      expect(dbQueries.updateProjectName.mock.calls).toHaveLength(1)
      expect(dbQueries.saveApplicationSession.mock.calls).toHaveLength(1)
      expect(context.bindings.savedApplicationSessionNotificationQueue).toStrictEqual(expectedNotificationMessage)
    })
  })
  it('Should save a valid session with contact ID, application type and reference. A notification should not be sent by default', async () => {
    await jest.isolateModulesAsync(async () => {
      const req = {
        body: {
          'contact-id': 'mock-contact-id',
          'application-type': 'Registration',
          'application-reference': ''
        }
      }
      req.body['application-reference'] = gainSiteReference
      const dbQueries = require('../../Shared/db-queries.js')
      const applicationSessionId = randomUUID()

      dbQueries.saveApplicationSession = jest.fn().mockImplementation(() => {
        return {
          rows: [
            {
              application_session_id: applicationSessionId
            }
          ]
        }
      })
      dbQueries.getProjectNameByApplicationReference = jest.fn().mockImplementation(() => {
        return {
          rows: [
            {
              project_name: 'project 1'
            }
          ]
        }
      })

      await saveApplicationSession(getContext(), req)
      const context = getContext()
      expect(context.res.status).toEqual(200)
      expect(context.res.body).toEqual(`"${gainSiteReference}"`)
      expect(dbQueries.createApplicationReference.mock.calls).toHaveLength(0)
      expect(dbQueries.saveApplicationSession.mock.calls).toHaveLength(1)
      expect(context.bindings.savedApplicationSessionNotificationQueue).toBeUndefined()
    })
  })

  it('Should save a valid session with contact ID, application type and reference. A notification should not be sent if disabled through configuration', async () => {
    await jest.isolateModulesAsync(async () => {
      process.env.SEND_NOTIFICATION_WHEN_APPLICATION_SESSION_SAVED = 'false'
      const req = {
        body: {
          'contact-id': 'mock-contact-id',
          'application-type': 'Registration',
          'application-reference': ''
        }
      }
      req.body['application-reference'] = gainSiteReference
      const dbQueries = require('../../Shared/db-queries.js')
      const applicationSessionId = randomUUID()

      dbQueries.saveApplicationSession = jest.fn().mockImplementation(() => {
        return {
          rows: [
            {
              application_session_id: applicationSessionId
            }
          ]
        }
      })
      dbQueries.getProjectNameByApplicationReference = jest.fn().mockImplementation(() => {
        return {
          rows: [
            {
              project_name: 'project 1'
            }
          ]
        }
      })
      await saveApplicationSession(getContext(), req)
      const context = getContext()
      expect(context.res.status).toEqual(200)
      expect(context.res.body).toEqual(`"${gainSiteReference}"`)
      expect(dbQueries.createApplicationReference.mock.calls).toHaveLength(0)
      expect(dbQueries.saveApplicationSession.mock.calls).toHaveLength(1)
      expect(context.bindings.savedApplicationSessionNotificationQueue).toBeUndefined()
    })
  })
  it('Should fail to save a request if a contact ID is missing, do no db queries and not send a notificaton', async () => {
    await jest.isolateModulesAsync(async () => {
      const req = {
        body: {
          'application-type': 'Registration',
          'application-reference': ''
        }
      }
      const dbQueries = require('../../Shared/db-queries.js')
      await saveApplicationSession(getContext(), req)
      const context = getContext()
      expect(context.res.status).toEqual(400)
      expect(dbQueries.createApplicationReference.mock.calls).toHaveLength(0)
      expect(dbQueries.saveApplicationSession.mock.calls).toHaveLength(0)
      expect(context.bindings.savedApplicationSessionNotificationQueue).toBeUndefined()
    })
  })
  it('Should fail to save a request if an application type is missing, do no db queries and not send a notificaton', async () => {
    await jest.isolateModulesAsync(async () => {
      const req = {
        body: {
          'contact-id': 'mock-contact-id',
          'application-reference': ''
        }
      }
      const dbQueries = require('../../Shared/db-queries.js')
      await saveApplicationSession(getContext(), req)
      const context = getContext()
      expect(context.res.status).toEqual(400)
      expect(dbQueries.createApplicationReference.mock.calls).toHaveLength(0)
      expect(dbQueries.saveApplicationSession.mock.calls).toHaveLength(0)
      expect(context.bindings.savedApplicationSessionNotificationQueue).toBeUndefined()
    })
  })
})
it('Should generate an allocation reference and notification when notifications are enabled and a valid request\'s session is saved using a contact ID and application type', async () => {
  await jest.isolateModulesAsync(async () => {
    process.env.SEND_NOTIFICATION_WHEN_APPLICATION_SESSION_SAVED = 'true'
    const applicationSessionId = randomUUID()

    const req = {
      body: {
        'contact-id': 'mock-contact-id',
        'application-type': 'Allocation',
        'application-reference': ''
      }
    }

    const expectedNotificationMessage = {
      id: applicationSessionId,
      notificationType: 'email'
    }

    const dbQueries = require('../../Shared/db-queries.js')
    dbQueries.createApplicationReference = jest.fn().mockImplementation(() => {
      return {
        rows: [
          {
            application_reference: gainSiteReference
          }
        ]
      }
    })
    dbQueries.saveApplicationSession = jest.fn().mockImplementation(() => {
      return {
        rows: [
          {
            application_session_id: applicationSessionId
          }
        ]
      }
    })
    dbQueries.getProjectNameByApplicationReference = jest.fn().mockImplementation(() => {
      return {
        rows: [
          {
            project_name: 'project 1'
          }
        ]
      }
    })
    await saveApplicationSession(getContext(), req)
    const context = getContext()
    expect(context.res.status).toEqual(200)
    expect(context.res.body).toEqual(`"${gainSiteReference}"`)
    expect(dbQueries.createApplicationReference.mock.calls).toHaveLength(1)
    expect(dbQueries.saveApplicationSession.mock.calls).toHaveLength(1)
    expect(context.bindings.savedApplicationSessionNotificationQueue).toStrictEqual(expectedNotificationMessage)
  })
})
