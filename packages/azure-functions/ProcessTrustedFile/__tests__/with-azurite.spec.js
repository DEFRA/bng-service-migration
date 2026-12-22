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
// container before each test, so each test puts the workbook in. The data
// extracted from it is checked in full in index.spec.js; these check the
// workbook is read from storage and extracted.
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
  })

  // Records today's behaviour: the function passes its context to
  // downloadStreamIfExists as the logger. The context has no warn (it's
  // context.log.warn), so for a missing file the storage code fails when it
  // logs, and land gets that error, not "Unable to retrieve blob". The webapp
  // shows the same upload error for both.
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
