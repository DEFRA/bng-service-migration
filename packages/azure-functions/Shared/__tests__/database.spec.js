/*
 * CDP Migration
 * New file: closing testing gap of the functions' database, which had no
 *   tests against a real database
 */

import { getDBConnection } from '@defra/bng-utils-lib'
import migrator from '../../../database-version-control/src/migrator.js'

// Runs against the unit tests' own Postgres. Like the migrator's tests, it applies every migration first and
// rolls them all back afterwards, so each test file finds an empty database and leaves one behind.
describe('The database the functions use', () => {
  let db

  beforeAll(async () => {
    await migrator.up()
    db = await getDBConnection()
  }, 30000)

  afterAll(async () => {
    try {
      await db?.end()
    } finally {
      await migrator.down({ to: 0 })
    }
  }, 30000)

  it.each([
    { place: 'Westminster', easting: 530000, northing: 179500, expected: true },
    { place: 'Edinburgh', easting: 325900, northing: 673500, expected: false }
  ])('fn_is_point_in_england_27700 gives $expected for $place', async ({ easting, northing, expected }) => {
    const result = await db.query(
      'SELECT bng.fn_is_point_in_england_27700($1, $2) AS is_in_england',
      [easting, northing]
    )

    expect(result.rows).toEqual([{ is_in_england: expected }])
  })
})
