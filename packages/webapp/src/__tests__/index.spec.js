/*
 * CDP Migration
 * Changes: tests are async and await the start-up instead of using done
 */

describe('server wrapper', () => {
  beforeAll(async () => {
    process.env.USE_MOCK_SERVER = 'true'
  })
  it('runs initialisation', async () => {
    await jest.isolateModulesAsync(async () => {
      jest.mock('../server.js')
      const { createServer, init } = require('../server.js')
      createServer.mockImplementation(() => Promise.resolve())
      init.mockImplementation(() => Promise.resolve())
      require('../index.js')
      // index.js doesn't return its start-up promise, so let it settle first
      await new Promise(resolve => setImmediate(resolve))
      expect(createServer).toHaveBeenCalled()
      expect(init).toHaveBeenCalled()
    })
  })

  it('has initialisation failure', async () => {
    await jest.isolateModulesAsync(async () => {
      jest.mock('../server.js')
      const { createServer, init } = require('../server.js')
      createServer.mockImplementation(() => Promise.resolve())
      init.mockImplementation(() => Promise.reject(new Error()))
      const processExitSpy = jest
        .spyOn(process, 'exit')
        .mockImplementation(code => {})
      require('../index')
      // index.js doesn't return its start-up promise, so let it settle first
      await new Promise(resolve => setImmediate(resolve))
      expect(init).toHaveBeenCalled()
      expect(createServer).toHaveBeenCalled()
      expect(processExitSpy).toHaveBeenCalledWith(1)
    })
  })
})
