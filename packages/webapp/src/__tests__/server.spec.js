import { getServer } from '../../.jest/setup.js'
import { SERVER_PORT } from '../utils/config.js'

describe('The server', () => {
  it('starts', async () => {
    expect(getServer().info.port).toEqual(Number(SERVER_PORT))
  })
})
