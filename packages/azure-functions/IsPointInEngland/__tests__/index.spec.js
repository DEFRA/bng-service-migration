/*
 * CDP Migration
 * Changes: tests are async; mocks set with plain imports, not
 *   isolateModulesAsync; checks the query's arguments; added tests for the
 *   query returning false, blank coordinates and a failing query
 */

import isPointInEngland from '../index.mjs'
import { isPointInEngland as isPointInEnglandQuery } from '../../Shared/db-queries.js'
import { getContext } from '../../.jest/setup.js'
import { databaseError } from '../../__test-helpers__/postgres.js'
jest.mock('@defra/bng-connectors-lib')
jest.mock('../../Shared/db-queries.js')

describe('is Point In England', () => {
  const postPoint = async (body) => {
    await isPointInEngland(getContext(), { body })
    return getContext().res
  }

  it.each([true, false])('Should return the query\'s answer, %s, if point is valid', async (inEngland) => {
    isPointInEnglandQuery.mockResolvedValue({
      rows: [{ fn_is_point_in_england_27700: inEngland }]
    })

    const res = await postPoint({ point: { easting: 1000, northing: 2000 } })

    expect(res.status).toEqual(200)
    expect(res.body).toEqual({ isPointInEngland: inEngland })
    expect(isPointInEnglandQuery).toHaveBeenCalledTimes(1)
    expect(isPointInEnglandQuery).toHaveBeenCalledWith(expect.anything(), [1000, 2000])
  })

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

  // Records today's behaviour: isNaN(null) and isNaN('') are both false, so a
  // blank coordinate passes the check and goes to the database
  it.each([null, ''])('Should send a blank easting of %p to the database', async (easting) => {
    isPointInEnglandQuery.mockResolvedValue({
      rows: [{ fn_is_point_in_england_27700: false }]
    })

    const res = await postPoint({ point: { easting, northing: 1000 } })

    expect(res.status).toEqual(200)
    expect(isPointInEnglandQuery).toHaveBeenCalledWith(expect.anything(), [easting, 1000])
  })

  // Records today's behaviour: a failing query gives a 400 with the database
  // error's details in the body. A database failure isn't the caller's fault,
  // and its details shouldn't leave the service
  it('Should return the database error\'s details if the query fails', async () => {
    isPointInEnglandQuery.mockRejectedValue(databaseError())

    const res = await postPoint({ point: { easting: 1000, northing: 2000 } })

    expect(res.status).toEqual(400)
    expect(JSON.parse(res.body)).toEqual({
      code: 'XX000',
      detail: 'mock database error detail'
    })
  })
})
