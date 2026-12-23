/*
 * CDP Migration
 * New file: closing testing gap of the functions' database and its queries,
 *   which had no tests against a real database
 */

import crypto, { randomUUID } from 'crypto'
import { getDBConnection } from '@defra/bng-utils-lib'
import migrator from '../../../database-version-control/src/migrator.js'
import submissionStatuses from '../application-statuses.js'
import {
  createApplicationReference,
  createCreditsAppReference,
  saveApplicationSession,
  deleteApplicationSession,
  getApplicationCountByContactIdAndOrganisationId,
  getApplicationSessionByReferenceContactIdAndApplicationType,
  getApplicationStatusesByContactIdAndOrganisationIdAndApplicationType,
  isPointInEngland,
  insertApplicationStatus,
  getApplicationStatus,
  updateProjectName,
  applicationStatuses
} from '../db-queries.js'

// Runs against the unit tests' own Postgres. Like the migrator's tests, it applies every migration first and
// rolls them all back afterwards, so each test file finds an empty database and leaves one behind.
// Each test makes its own data with random contact IDs and references, and only reads back what it made,
// so the tests don't see each other's rows.
describe('The database the functions use', () => {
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

  const newRegistration = async (contactId, organisationId = null) => {
    const result = await createApplicationReference(db, [contactId, 'Registration', organisationId])
    return result.rows[0].application_reference
  }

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

  describe('createApplicationReference', () => {
    it('stores and returns a new registration reference', async () => {
      const contactId = randomUUID()
      const organisationId = randomUUID()

      const reference = await newRegistration(contactId, organisationId)

      expect(reference).toMatch(/^BNGREG-[0-9A-Z]{5}-A[0-9A-Z]{4}$/)
      const stored = await db.query(
        'SELECT contact_id, application_type, organisation_id FROM bng.application_reference WHERE application_reference = $1',
        [reference]
      )
      expect(stored.rows).toEqual([{ contact_id: contactId, application_type: 'Registration', organisation_id: organisationId }])
    })

    // SaveApplicationSession passes on any application type it's sent. Its tests mock this refusal; this checks it
    it('refuses an application type the database doesn\'t know', async () => {
      await expect(
        createApplicationReference(db, [randomUUID(), 'Unknown', null])
      ).rejects.toMatchObject({ code: '22P02' })
    })
  })

  describe('createCreditsAppReference', () => {
    it('stores and returns a new credits reference', async () => {
      const result = await createCreditsAppReference(db, [randomUUID(), 'CreditsPurchase', null])

      expect(result.rows).toEqual([{ application_reference: expect.stringMatching(/^BNGCRD-[0-9A-Z]{5}-A[0-9A-Z]{4}$/) }])
    })

    // ProcessCreditsPurchaseApplication passes no contact ID when the request has no reference (it reads
    // applicant.contactId, where the webapp sends applicant.id). Its test mocks this refusal; this checks it
    it('refuses a reference with no contact ID', async () => {
      await expect(createCreditsAppReference(db, [undefined, 'CreditsPurchase', undefined]))
        .rejects.toMatchObject({ code: '23502', column: 'contact_id' })
    })
  })

  // Two random references can be the same, so both functions try again, with new random characters, when the
  // reference they made is already taken
  describe('when the reference is already taken', () => {
    afterEach(() => {
      jest.restoreAllMocks()
    })

    it.each([
      { name: 'createApplicationReference', createReference: createApplicationReference, prefix: 'BNGREG', applicationType: 'Registration' },
      { name: 'createCreditsAppReference', createReference: createCreditsAppReference, prefix: 'BNGCRD', applicationType: 'CreditsPurchase' }
    ])('$name tries again with a new reference', async ({ createReference, prefix, applicationType }) => {
      const takenReference = `${prefix}-00000-A0000`
      const otherContactId = randomUUID()
      await db.query(
        'INSERT INTO bng.application_reference (application_reference, contact_id, application_type) VALUES ($1, $2, $3)',
        [takenReference, otherContactId, applicationType]
      )
      // Each reference has 9 random characters: all '0' on the first try, then all '1'
      const randomInt = jest.spyOn(crypto, 'randomInt')
      for (let i = 0; i < 9; i++) {
        randomInt.mockReturnValueOnce(0)
      }
      randomInt.mockReturnValue(1)
      const contactId = randomUUID()

      const result = await createReference(db, [contactId, applicationType, null])

      const newReference = `${prefix}-11111-A1111`
      expect(result.rows).toEqual([{ application_reference: newReference }])
      const stored = await db.query(
        'SELECT application_reference, contact_id FROM bng.application_reference WHERE application_reference = ANY($1) ORDER BY application_reference',
        [[takenReference, newReference]]
      )
      expect(stored.rows).toEqual([
        { application_reference: takenReference, contact_id: otherContactId },
        { application_reference: newReference, contact_id: contactId }
      ])
    })
  })

  describe('saveApplicationSession', () => {
    it('stores a new session', async () => {
      const contactId = randomUUID()
      const reference = await newRegistration(contactId)

      const result = await saveApplicationSession(db, [reference, JSON.stringify({ step: 1 })])

      expect(result.rows).toEqual([{ application_session_id: expect.any(String) }])
      const session = await getApplicationSessionByReferenceContactIdAndApplicationType(db, [reference, contactId, 'Registration'])
      expect(session.rows).toEqual([{ application_session: { step: 1 } }])
    })

    it('replaces the session already saved for the reference', async () => {
      const contactId = randomUUID()
      const reference = await newRegistration(contactId)
      const first = await saveApplicationSession(db, [reference, JSON.stringify({ step: 1 })])

      const second = await saveApplicationSession(db, [reference, JSON.stringify({ step: 2 })])

      expect(second.rows).toEqual(first.rows)
      const session = await getApplicationSessionByReferenceContactIdAndApplicationType(db, [reference, contactId, 'Registration'])
      expect(session.rows).toEqual([{ application_session: { step: 2 } }])
    })
  })

  describe('getApplicationSessionByReferenceContactIdAndApplicationType', () => {
    it('returns nothing for another contact or application type', async () => {
      const contactId = randomUUID()
      const reference = await newRegistration(contactId)
      await saveApplicationSession(db, [reference, JSON.stringify({})])

      const otherContact = await getApplicationSessionByReferenceContactIdAndApplicationType(db, [reference, randomUUID(), 'Registration'])
      const otherType = await getApplicationSessionByReferenceContactIdAndApplicationType(db, [reference, contactId, 'Allocation'])

      expect(otherContact.rows).toEqual([])
      expect(otherType.rows).toEqual([])
    })
  })

  describe('deleteApplicationSession', () => {
    it('deletes the session for the reference', async () => {
      const contactId = randomUUID()
      const reference = await newRegistration(contactId)
      await saveApplicationSession(db, [reference, JSON.stringify({})])

      const result = await deleteApplicationSession(db, [reference])

      expect(result.rowCount).toBe(1)
      const session = await getApplicationSessionByReferenceContactIdAndApplicationType(db, [reference, contactId, 'Registration'])
      expect(session.rows).toEqual([])
    })
  })

  describe('getApplicationCountByContactIdAndOrganisationId', () => {
    it('counts the applications for a contact and organisation', async () => {
      const contactId = randomUUID()
      const organisationId = randomUUID()
      await newRegistration(contactId, organisationId)
      await newRegistration(contactId, organisationId)
      await newRegistration(contactId)

      const result = await getApplicationCountByContactIdAndOrganisationId(db, [contactId, organisationId])

      // COUNT is a bigint, which pg returns as a string
      expect(result.rows).toEqual([{ contact_id: contactId, application_count: '2' }])
    })

    it('counts the applications with no organisation when none is given', async () => {
      const contactId = randomUUID()
      await newRegistration(contactId)
      await newRegistration(contactId, randomUUID())

      const result = await getApplicationCountByContactIdAndOrganisationId(db, [contactId, null])

      expect(result.rows).toEqual([{ contact_id: contactId, application_count: '1' }])
    })

    it('returns nothing for a contact with no applications', async () => {
      const result = await getApplicationCountByContactIdAndOrganisationId(db, [randomUUID(), null])

      expect(result.rows).toEqual([])
    })
  })

  describe('getApplicationStatusesByContactIdAndOrganisationIdAndApplicationType', () => {
    it('lists in progress applications, then submitted ones', async () => {
      const contactId = randomUUID()
      const inProgress = await newRegistration(contactId)
      await updateProjectName(db, [inProgress, 'Project in progress'])
      await saveApplicationSession(db, [inProgress, JSON.stringify({})])
      const received = await newRegistration(contactId)
      await insertApplicationStatus(db, [received, submissionStatuses.submitted])
      // Another organisation's application, and another type, are left out. Each has a saved session and a
      // status, so the joins in both halves of the query keep them, and only the filters can leave them out.
      const otherOrganisation = await newRegistration(contactId, randomUUID())
      const creditsResult = await createCreditsAppReference(db, [contactId, 'CreditsPurchase', null])
      const credits = creditsResult.rows[0].application_reference
      for (const reference of [otherOrganisation, credits]) {
        await saveApplicationSession(db, [reference, JSON.stringify({})])
        await insertApplicationStatus(db, [reference, submissionStatuses.submitted])
      }

      const result = await getApplicationStatusesByContactIdAndOrganisationIdAndApplicationType(db, [contactId, null, 'Registration'])

      expect(result.rows).toEqual([
        {
          application_reference: inProgress,
          project_name: 'Project in progress',
          date_modified: expect.any(Date),
          application_status: applicationStatuses.inProgress
        },
        {
          application_reference: received,
          project_name: null,
          date_modified: expect.any(Date),
          application_status: applicationStatuses.received
        }
      ])
    })
  })

  describe('insertApplicationStatus and getApplicationStatus', () => {
    it('stores a status and reads it back', async () => {
      const reference = await newRegistration(randomUUID())

      await insertApplicationStatus(db, [reference, submissionStatuses.submitted])
      const result = await getApplicationStatus(db, [reference])

      expect(result.rows).toEqual([{ application_status: submissionStatuses.submitted }])
    })

    it('getApplicationStatus returns nothing for a reference with no status', async () => {
      const reference = await newRegistration(randomUUID())

      const result = await getApplicationStatus(db, [reference])

      expect(result.rows).toEqual([])
    })
  })

  describe('updateProjectName', () => {
    it('changes the project name only when it is different', async () => {
      const reference = await newRegistration(randomUUID())

      const changed = await updateProjectName(db, [reference, 'My project'])
      const unchanged = await updateProjectName(db, [reference, 'My project'])

      expect(changed.rowCount).toBe(1)
      expect(unchanged.rowCount).toBe(0)
      const stored = await db.query(
        'SELECT project_name FROM bng.application_reference WHERE application_reference = $1',
        [reference]
      )
      expect(stored.rows).toEqual([{ project_name: 'My project' }])
    })
  })

  describe('isPointInEngland', () => {
    // The column name is what the IsPointInEngland function reads
    it.each([
      { place: 'Westminster', easting: 530000, northing: 179500, expected: true },
      { place: 'Edinburgh', easting: 325900, northing: 673500, expected: false }
    ])('gives $expected for $place', async ({ easting, northing, expected }) => {
      const result = await isPointInEngland(db, [easting, northing])

      expect(result.rows).toEqual([{ fn_is_point_in_england_27700: expected }])
    })
  })
})
