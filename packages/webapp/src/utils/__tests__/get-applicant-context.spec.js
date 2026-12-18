/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done
 */

import constants from '../constants.js'
import getApplicantContext from '../get-applicant-context.js'
import Session from '../../__test-helpers__/session.js'
describe('get-applicant-context', () => {
  let account
  beforeEach(() => {
    account = {
      idTokenClaims: {
        firstName: 'John',
        lastName: 'Smith',
        email: 'john.smith@test.com',
        contactId: 'mock contact id'
      }
    }
  })
  it('should return correct details when the applicant is an agent', async () => {
    await jest.isolateModulesAsync(async () => {
      Object.assign(account.idTokenClaims, {
        enrolmentCount: 1,
        currentRelationshipId: 'mock relationship id',
        relationships: ['mock relationship id:::0:Citizen:0'],
        roles: ['mock relationship id:Standard User:2']
      })
      const session = new Session()
      session.set(
        constants.redisKeys.IS_AGENT,
        constants.APPLICANT_IS_AGENT.YES
      )
      const applicantContext = getApplicantContext(account, session)
      expect(applicantContext).toStrictEqual({
        applicationSpecificGuidance:
          'must be named as a landowner or leaseholder on the legal agreement to apply.',
        confirmationText:
          'I confirm my Defra account details are up to date and I will be applying as John Smith',
        noOrganisationsLinkedToDefraAccount: true,
        representing: 'Myself (John Smith)',
        subject: 'John Smith'
      })
    })
  })
  it('should return correct details when the applicant is a landowner representing themselves', async () => {
    await jest.isolateModulesAsync(async () => {
      Object.assign(account.idTokenClaims, {
        enrolmentCount: 1,
        currentRelationshipId: 'mock relationship id',
        relationships: ['mock relationship id:::0:Citizen:0'],
        roles: ['mock relationship id:Standard User:2']
      })
      const session = new Session()
      session.set(
        constants.redisKeys.LANDOWNER_TYPE,
        constants.individualOrOrganisationTypes.INDIVIDUAL
      )
      const applicantContext = getApplicantContext(account, session)
      expect(applicantContext).toStrictEqual({
        applicationSpecificGuidance:
          'must be named as a landowner or leaseholder on the legal agreement to apply.',
        confirmationText:
          'I confirm my Defra account details are up to date and I will be applying as John Smith',
        noOrganisationsLinkedToDefraAccount: true,
        representing: 'Myself (John Smith)',
        subject: 'John Smith'
      })
    })
  })
  it('should return correct details when the applicant is a landowner representing an organisation', async () => {
    await jest.isolateModulesAsync(async () => {
      Object.assign(account.idTokenClaims, {
        enrolmentCount: 1,
        currentRelationshipId: 'mock relationship id',
        relationships: [
          'mock relationship id:mock organisation id:mock organisation:0:Employee:0'
        ],
        roles: ['mock relationship id:Standard User:3']
      })
      const session = new Session()
      session.set(
        constants.redisKeys.LANDOWNER,
        constants.individualOrOrganisationTypes.ORGANISATION
      )
      const applicantContext = getApplicantContext(account, session)
      expect(applicantContext).toStrictEqual({
        applicationSpecificGuidance:
          ', the landowner or leaseholder you represent must be named on the legal agreement to apply.',
        confirmationText:
          'I confirm my Defra account details are up to date and I will be applying as John Smith for mock organisation',
        noOrganisationsLinkedToDefraAccount: false,
        organisationId: 'mock organisation id',
        organisation: 'mock organisation',
        representing: 'mock organisation',
        subject: 'mock organisation'
      })
    })
  })
  it('should return correct details when the applicant is a non-relevant person representing themselves', async () => {
    await jest.isolateModulesAsync(async () => {
      Object.assign(account.idTokenClaims, {
        enrolmentCount: 1,
        currentRelationshipId: 'mock relationship id',
        relationships: ['mock relationship id:::0:Citizen:0'],
        roles: ['mock relationship id:Standard User:2']
      })
      const session = new Session()
      session.set(
        constants.redisKeys.DEVELOPER_LANDOWNER_OR_LEASEHOLDER,
        constants.DEVELOPER_IS_LANDOWNER_OR_LEASEHOLDER.NO
      )
      const applicantContext = getApplicantContext(account, session)
      expect(applicantContext).toStrictEqual({
        confirmationText:
          'I confirm my Defra account details are up to date and I will be applying as John Smith',
        noOrganisationsLinkedToDefraAccount: true,
        representing: 'Myself (John Smith)',
        subject: 'John Smith'
      })
      expect(applicantContext.applicationSpecificGuidance).toBeUndefined()
    })
  })
  it('should return correct details when the applicant is a non-relevant person representing an organisation', async () => {
    await jest.isolateModulesAsync(async () => {
      Object.assign(account.idTokenClaims, {
        enrolmentCount: 1,
        currentRelationshipId: 'mock relationship id',
        relationships: ['mock relationship id:mock organisation id:mock organisation:0:Employee:0'],
        roles: ['mock relationship id:Standard User:3']
      })
      const session = new Session()
      session.set(
        constants.redisKeys.DEVELOPER_LANDOWNER_OR_LEASEHOLDER,
        constants.DEVELOPER_IS_LANDOWNER_OR_LEASEHOLDER.NO,
        constants.redisKeys.LANDOWNER,
        constants.individualOrOrganisationTypes.ORGANISATION
      )
      const applicantContext = getApplicantContext(account, session)
      expect(applicantContext).toStrictEqual({
        confirmationText: 'I confirm my Defra account details are up to date and I will be applying as John Smith for mock organisation',
        noOrganisationsLinkedToDefraAccount: false,
        organisationId: 'mock organisation id',
        organisation: 'mock organisation',
        representing: 'mock organisation',
        subject: 'mock organisation'
      })
      expect(applicantContext.applicationSpecificGuidance).toBeUndefined()
    })
  })
})
