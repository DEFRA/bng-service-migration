/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done; removed
 *   spaces from the end of test names; renamed test helpers to start with
 *   expect; replaced the tests, which only checked for a 200 and some body
 *   from a 4.0 workbook the function doesn't read, with tests of each response
 *   the webapp can get, including for files that can't be read or are missing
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
    expect(JSON.parse(res.body).metricData.validation).toEqual({
      isMetricWorkbook: true,
      isSupportedVersion: true,
      isOffsiteDataPresent: true,
      areOffsiteTotalsCorrect: true,
      isDraftVersion: false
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
