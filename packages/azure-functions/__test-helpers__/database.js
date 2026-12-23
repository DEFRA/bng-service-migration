/*
 * CDP Migration
 * New file: set-up for tests of the functions against a real database
 */

import { getDBConnection } from '@defra/bng-utils-lib'
import migrator from '../../database-version-control/src/migrator.js'

// Applies every migration before a test file's tests and rolls them all back
// afterwards, on the unit tests' own Postgres, so each test file finds an
// empty database and leaves one behind. Call it inside a describe block. It
// returns a connection for the query functions, for tests to make their data
// and read back what the function did.
export const setUpDatabase = () => {
  let db

  beforeAll(async () => {
    await migrator.up()
    db = await getDBConnection()
  }, 30000)

  afterAll(async () => {
    try {
      // The migrations can't all be rolled back while there are applications: one removes an application type
      await db?.query('TRUNCATE bng.application_reference CASCADE')
      await db?.end()
    } finally {
      await migrator.down({ to: 0 })
    }
  }, 30000)

  return { query: (...args) => db.query(...args) }
}
