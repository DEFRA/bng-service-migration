/*
 * CDP Migration
 * New file: closing testing gap of ProcessTrustedFile, which had no tests
 *   against real storage: a real workbook read, extracted and returned, and a
 *   missing file
 */

import fs from 'fs'
import processTrustedFile from '../index.mjs'
import { getContext } from '../../.jest/setup.js'
import { blobStorageConnector } from '@defra/bng-connectors-lib'

const METRIC_FILE_PATH = 'packages/bng-metric-service/src/__mock-data__/metric-file/metric-4.1.xlsm'

// Nothing mocked: the workbook is put into Azurite, which the unit tests run
// against, and the function reads it from there. .jest/setup.js recreates the
// container before each test, so each test puts the workbook in.
describe('Trusted file processing with Azurite', () => {
  const blobName = 'mock-session-id/metric-upload/metric-4.1.xlsm'
  const containerName = 'customer-uploads'

  it.each([
    'metric-upload',
    'developer-metric-upload',
    'credits-metric-upload'
  ])('Should return the metric data extracted from the file in storage for %s', async (uploadType) => {
    await blobStorageConnector.uploadStream(
      { containerName, blobName },
      fs.createReadStream(METRIC_FILE_PATH)
    )

    await processTrustedFile(getContext(), {
      body: { uploadType, blobName, containerName }
    })

    const res = getContext().res
    expect(res.status).toEqual(200)
    const { metricData } = JSON.parse(res.body)
    expect(metricData.startPage).toMatchObject({
      projectName: 'Gain Site 2 for Digital',
      planningAuthority: 'Example',
      cells: { version: 4.1 }
    })
    expect(metricData.validation).toEqual({
      isMetricWorkbook: true,
      isSupportedVersion: true,
      isOffsiteDataPresent: true,
      areOffsiteTotalsCorrect: true,
      isDraftVersion: false
    })
    expect(metricData.d1[0]).toMatchObject({
      'Broad habitat': 'Cropland',
      'Habitat type': 'Cereal crops',
      'Area (hectares)': 1,
      'Habitat reference Number': 'H1'
    })
    // The number of rows read from each sheet
    expect({
      d1: metricData.d1.length,
      d2: metricData.d2.length,
      d3: metricData.d3.length,
      e1: metricData.e1.length,
      e2: metricData.e2.length,
      e3: metricData.e3.length,
      f1: metricData.f1.length,
      f2: metricData.f2.length,
      f3: metricData.f3.length,
      habitatOffSiteGainSiteSummary: metricData.habitatOffSiteGainSiteSummary.length,
      hedgeOffSiteGainSiteSummary: metricData.hedgeOffSiteGainSiteSummary.length,
      waterCourseOffSiteGainSiteSummary: metricData.waterCourseOffSiteGainSiteSummary.length
    }).toEqual({
      d1: 6,
      d2: 4,
      d3: 3,
      e1: 2,
      e2: 2,
      e3: 2,
      f1: 2,
      f2: 1,
      f3: 2,
      habitatOffSiteGainSiteSummary: 4,
      hedgeOffSiteGainSiteSummary: 2,
      waterCourseOffSiteGainSiteSummary: 1
    })
  })

  // The function passes its context to downloadStreamIfExists as the logger.
  // The context has no warn (it's context.log.warn), so for a missing file the
  // storage code fails when it logs, and land gets that error, not "Unable to
  // retrieve blob". The webapp shows the same upload error for both.
  it('Should return the logging error for a missing land metric file', async () => {
    await processTrustedFile(getContext(), {
      body: { uploadType: 'metric-upload', blobName, containerName }
    })

    const res = getContext().res
    expect(res.status).toEqual(200)
    expect(JSON.parse(res.body)).toEqual({
      errorMessage: 'logger.warn is not a function'
    })
  })
})
