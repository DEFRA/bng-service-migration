/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done; removed
 *   spaces from the end of test names; renamed test helpers to start with
 *   expect; replaced the tests, which only checked for a 200 and some body
 *   from a 4.0 workbook the function doesn't read, with tests of each response
 *   the webapp can get, including for files that can't be read or are missing;
 *   added a test for a request with no body
 */

import fs from 'fs'
import { Readable } from 'stream'
import processTrustedFile from '../index.mjs'
import { getContext } from '../../.jest/setup.js'
import { blobStorageConnector } from '@defra/bng-connectors-lib'
jest.mock('@defra/bng-connectors-lib')

const METRIC_FILE_PATH = 'packages/bng-metric-service/src/__mock-data__/metric-file/metric-4.1.xlsm'

// An unreadable or missing file is handled differently by upload type: land
// gets a 200 with an error message, while developer and credits get a 400
// labelled UNKNOWN-UPLOAD-TYPE.
describe('Trusted file processing', () => {
  const request = {
    blobName: 'mock-session-id/metric-upload/mock-metric.xlsm',
    containerName: 'customer-uploads'
  }

  const postProcessTrustedFile = async (body) => {
    await processTrustedFile(getContext(), { body })
    return getContext().res
  }

  const mockDownload = (contents) =>
    blobStorageConnector.downloadStreamIfExists.mockResolvedValue({
      readableStreamBody: Readable.from([contents])
    })

  it.each([
    'metric-upload',
    'developer-metric-upload',
    'credits-metric-upload'
  ])('Should return the extracted metric data for %s', async (uploadType) => {
    mockDownload(fs.readFileSync(METRIC_FILE_PATH))

    const res = await postProcessTrustedFile({ ...request, uploadType })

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
    expect(blobStorageConnector.downloadStreamIfExists).toHaveBeenCalledWith(
      expect.anything(),
      { ...request, uploadType }
    )
  })

  it('Should return a 400 for an unknown upload type, without reading storage', async () => {
    const res = await postProcessTrustedFile({
      ...request,
      uploadType: 'unknown-upload-type'
    })

    expect(res.status).toEqual(400)
    expect(res.body).toEqual({
      code: 'UNKNOWN-UPLOAD-TYPE',
      uploadType: 'unknown-upload-type'
    })
    expect(blobStorageConnector.downloadStreamIfExists).not.toHaveBeenCalled()
  })

  // Records today's behaviour: a request with no body is the caller's mistake,
  // so it should get a 400. Instead the function throws, which the Functions
  // host answers with a 500: the error handler reads the upload type from the
  // missing body again
  it('Should throw for a request with no body', async () => {
    await expect(postProcessTrustedFile()).rejects.toThrow(
      "Cannot read properties of undefined (reading 'uploadType')"
    )
  })

  describe('For a land metric', () => {
    it('Should return a 200 with an error message for an unreadable file', async () => {
      mockDownload(Buffer.from('not a workbook'))

      const res = await postProcessTrustedFile({
        ...request,
        uploadType: 'metric-upload'
      })

      expect(res.status).toEqual(200)
      expect(JSON.parse(res.body)).toEqual({
        errorMessage: 'Workbook is not a valid metric'
      })
    })

    // Storage is mocked here, so this checks the "no file" branch only. With
    // real storage, the storage code fails first when it logs, and land gets
    // "logger.warn is not a function" instead: see with-azurite.spec.js
    it('Should return a 200 with an error message for a missing file', async () => {
      blobStorageConnector.downloadStreamIfExists.mockResolvedValue(undefined)

      const res = await postProcessTrustedFile({
        ...request,
        uploadType: 'metric-upload'
      })

      expect(res.status).toEqual(200)
      expect(JSON.parse(res.body)).toEqual({
        errorMessage: 'Unable to retrieve blob'
      })
    })
  })

  // Records today's behaviour: developer and credits answer an unreadable or
  // missing file with a 400 labelled UNKNOWN-UPLOAD-TYPE, though the upload
  // type is known, and the webapp leaves the file in storage. Land answers
  // with a 200 and an error message, and the webapp deletes the file
  describe.each(['developer-metric-upload', 'credits-metric-upload'])('For %s', (uploadType) => {
    const unknownUploadType = {
      code: 'UNKNOWN-UPLOAD-TYPE',
      uploadType
    }

    it('Should return a 400 labelled UNKNOWN-UPLOAD-TYPE for an unreadable file', async () => {
      mockDownload(Buffer.from('not a workbook'))

      const res = await postProcessTrustedFile({ ...request, uploadType })

      expect(res.status).toEqual(400)
      expect(res.body).toEqual(unknownUploadType)
    })

    it('Should return a 400 labelled UNKNOWN-UPLOAD-TYPE for a missing file', async () => {
      blobStorageConnector.downloadStreamIfExists.mockResolvedValue(undefined)

      const res = await postProcessTrustedFile({ ...request, uploadType })

      expect(res.status).toEqual(400)
      expect(res.body).toEqual(unknownUploadType)
    })
  })
})
