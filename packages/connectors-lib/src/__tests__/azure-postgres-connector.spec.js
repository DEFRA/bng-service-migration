/*
 * CDP Migration
 * Changes: the query and end tests check that the pool is called
 */

import { postgresConnector } from '../azure-postgres-connector.js'

const mockQuery = jest.fn()
const mockEnd = jest.fn()
jest.mock('pg', () => ({
  Pool: jest.fn(() => ({ query: mockQuery, end: mockEnd }))
}))

describe('PostgresConnector', () => {
  it('should initialise', () => {
    const db = new postgresConnector.Db('testConnectionString')
    expect(typeof db.init).toEqual('function')
    expect(typeof db.query).toEqual('function')
    expect(typeof db.end).toEqual('function')
  })
  it('should query', async () => {
    const mockResult = { rows: [{ id: 1 }] }
    mockQuery.mockResolvedValueOnce(mockResult)
    const db = new postgresConnector.Db('testConnectionString')
    const result = await db.query('test query', ['test value'])
    expect(mockQuery).toHaveBeenCalledWith('test query', ['test value'])
    expect(result).toEqual(mockResult)
  })
  it('should end', async () => {
    const db = new postgresConnector.Db('testConnectionString')
    await db.end()
    expect(mockEnd).toHaveBeenCalledTimes(1)
  })
})
