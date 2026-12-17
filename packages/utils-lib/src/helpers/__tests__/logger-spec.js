/*
 * CDP Migration
 * Changes: removed async from setTimeout callbacks that await nothing; tests
 *   are async and await the wait instead of using done
 */

describe('The logger', () => {
  const timeout = 1000
  it('should be configured to log at warning level and above by default', async () => {
    await jest.isolateModulesAsync(async () => {
      const logger = require('../logger.js')
      // Finishing the test in setImmediate is not long enough to conclude async operations
      await new Promise(resolve => setTimeout(resolve, timeout))
      expect(logger.default.level).toEqual('warn')
    })
  })
  it('should log at a configured level and above', async () => {
    await jest.isolateModulesAsync(async () => {
      process.env.LOG_LEVEL = 'info'
      const logger = require('../logger.js')
      // Finishing the test in setImmediate is not long enough to conclude async operations
      await new Promise(resolve => setTimeout(resolve, timeout))
      expect(logger.default.level).toEqual('info')
    })
  })
  it('should log at warning level when an invalid log level is configured', async () => {
    await jest.isolateModulesAsync(async () => {
      process.env.LOG_LEVEL = 'invalid'
      // Change the NODE_ENV to confiure use of pino-pretty. This increases test coverage.
      process.env.NODE_ENV = 'development'
      const logger = require('../logger.js')
      // Finishing the test in setImmediate is not long enough to conclude async operations
      await new Promise(resolve => setTimeout(resolve, timeout))
      expect(logger.default.level).toEqual('warn')
    })
  })
})
