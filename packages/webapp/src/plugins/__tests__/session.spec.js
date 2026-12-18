/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done
 */

describe('session', () => {
  it('Should return normal session object', async () => {
    await jest.isolateModulesAsync(async () => {
      const session = require('../session')
      expect(session.default.options).not.toBeUndefined()
    })
  })
  it('Should return session object with cookie isSecure as true if environment variable set to true', async () => {
    await jest.isolateModulesAsync(async () => {
      process.env.COOKIE_IS_SECURE = 'true'
      const session = require('../session')
      expect(session.default.options).not.toBeUndefined()
      expect(session.default.options.cookieOptions.isSecure).toEqual(true)
    })
  })
  it('Should return session object with cookie isSecure as false if environment variable set to false', async () => {
    await jest.isolateModulesAsync(async () => {
      process.env.COOKIE_IS_SECURE = 'false'
      const session = require('../session')
      expect(session.default.options).not.toBeUndefined()
      expect(session.default.options.cookieOptions.isSecure).toEqual(false)
    })
  })
})
