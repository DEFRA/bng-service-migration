/*
 * CDP Migration
 * Changes: tests are async; mocks set with plain imports, not
 *   isolateModulesAsync; the tests of query results replaced by tests against a
 *   real database, in non-submit-functions-with-database.spec.js
 */

// Requests refused before any query runs. The rest are in
// Shared/__tests__/non-submit-functions-with-database.spec.js

import isPointInEngland from '../index.mjs'
import { isPointInEngland as isPointInEnglandQuery } from '../../Shared/db-queries.js'
import { getContext } from '../../.jest/setup.js'
jest.mock('@defra/bng-connectors-lib')
jest.mock('../../Shared/db-queries.js')

describe('is Point In England', () => {
  const postPoint = async (body) => {
    await isPointInEngland(getContext(), { body })
    return getContext().res
  }

  it('Should fail if no point', async () => {
    const res = await postPoint({})

    expect(res.status).toEqual(400)
    expect(res.body).toEqual('{}')
    expect(isPointInEnglandQuery).not.toHaveBeenCalled()
  })

  it('Should fail if no easting', async () => {
    const res = await postPoint({ point: { northing: 1000 } })

    expect(res.status).toEqual(400)
    expect(res.body).toEqual('{}')
    expect(isPointInEnglandQuery).not.toHaveBeenCalled()
  })

  it('Should fail if no northing', async () => {
    const res = await postPoint({ point: { easting: 1000 } })

    expect(res.status).toEqual(400)
    expect(res.body).toEqual('{}')
    expect(isPointInEnglandQuery).not.toHaveBeenCalled()
  })
})
