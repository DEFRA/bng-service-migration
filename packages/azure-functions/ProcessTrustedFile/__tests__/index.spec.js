/*
 * CDP Migration
 * Changes: tests are async and use isolateModulesAsync instead of done; removed
 *   spaces from the end of test names
 */

import processTrustedFile from '../index.mjs'
import { getContext } from '../../.jest/setup.js'
import { Readable } from 'stream'
import { blobStorageConnector } from '@defra/bng-connectors-lib'
import fs from 'fs'
jest.mock('@defra/bng-connectors-lib')

const METRIC_FILE_EXTENSION = '.xlsx'
const DEVELOPER_METRIC_UPLOAD_TYPE = 'developer-metric-upload'
const CREDITS_PURCHASE_METRIC_UPLOAD_TYPE = 'credits-metric-upload'
const LOJ_METRIC_UPLOAD_TYPE = 'metric-upload'

describe('Trusted file processing', () => {
  it('should process a known metric file.', async () => {
    await performValidMetricFileProcessingTest(METRIC_FILE_EXTENSION)
  })

  it('should process a known developer metric file.', async () => {
    await performDeveloperValidMetricFileProcessingTest(METRIC_FILE_EXTENSION)
  })

  it('should process a known credits metric file.', async () => {
    await performCreditsValidMetricFileProcessingTest(METRIC_FILE_EXTENSION)
  })

  it('should not process an unsupported file type.', async () => {
    await jest.isolateModulesAsync(async () => {
      const filename = 'mock-data.json'
      const userId = 'mockSessionId'
      const uploadType = 'unknown-upload-type'
      const expectedRes = {
        status: 400,
        body: {
          code: 'UNKNOWN-UPLOAD-TYPE',
          uploadType
        }
      }
      const req = {
        body: {
          uploadType,
          location: `${userId}/mockUploadType/${filename}`
        }
      }

      await processTrustedFile(getContext(), req)
      expect(getContext().res.status).toEqual(400)
      expect(getContext().res.body).toStrictEqual(expectedRes.body)
    })
  })

  it('Should process a trusted LOJ metric file', async () => {
    await jest.isolateModulesAsync(async () => {
      const context = getContext()
      blobStorageConnector.downloadStreamIfExists = jest.fn().mockImplementation(async () => {
        const readStream = fs.createReadStream('packages/azure-functions/ProcessTrustedFile/__mock-data__/metric-file/metric-4.0.2.xlsm')
        const readableStream = Readable.from(readStream)
        return {
          readableStreamBody: readableStream
        }
      })
      await processTrustedFile(context, {
        body: {
          uploadType: LOJ_METRIC_UPLOAD_TYPE,
          location: 'test',
          containerName: 'test'
        }
      })
      expect(blobStorageConnector.downloadStreamIfExists).toHaveBeenCalled()
      expect(context.res.status).toEqual(200)
      expect(context.res.body).toBeDefined()
    })
  })

  it('Should process a trusted developer metric file', async () => {
    await jest.isolateModulesAsync(async () => {
      const context = getContext()
      blobStorageConnector.downloadStreamIfExists = jest.fn().mockImplementation(async () => {
        const readStream = fs.createReadStream('packages/azure-functions/ProcessTrustedFile/__mock-data__/metric-file/metric-4.0.2.xlsm')
        const readableStream = Readable.from(readStream)
        return {
          readableStreamBody: readableStream
        }
      })
      await processTrustedFile(context, {
        body: {
          uploadType: DEVELOPER_METRIC_UPLOAD_TYPE,
          location: 'test',
          containerName: 'test'
        }
      })

      expect(blobStorageConnector.downloadStreamIfExists).toHaveBeenCalled()
      expect(context.res.status).toEqual(200)
      expect(context.res.body).toBeDefined()
    })
  })

  it('Should process a trusted credits metric file', async () => {
    await jest.isolateModulesAsync(async () => {
      const context = getContext()
      blobStorageConnector.downloadStreamIfExists = jest.fn().mockImplementation(async () => {
        const readStream = fs.createReadStream('packages/azure-functions/ProcessTrustedFile/__mock-data__/metric-file/metric-4.0.2.xlsm')
        const readableStream = Readable.from(readStream)
        return {
          readableStreamBody: readableStream
        }
      })
      await processTrustedFile(context, {
        body: {
          uploadType: CREDITS_PURCHASE_METRIC_UPLOAD_TYPE,
          location: 'test',
          containerName: 'test'
        }
      })

      expect(blobStorageConnector.downloadStreamIfExists).toHaveBeenCalled()
      expect(context.res.status).toEqual(200)
      expect(context.res.body).toBeDefined()
    })
  })
})

const buildConfig = (fileExtension, uploadType, epsg) => {
  const userId = 'mock-session-id'
  const filenameRoot = 'mock-data'
  const fileDirectory = `${userId}/mockUploadType`
  const filename = `${filenameRoot}${fileExtension}`
  const outputFileLocation = `${fileDirectory}/${filenameRoot}`
  const mapConfig = {
    centroid: 'mock centroid',
    epsg: epsg || 'mock EPSG',
    extent: ['mock extent']
  }

  const metricData = {
    startPage: {
      projectName: 'mock project',
      projectAuthority: 'mock authority'
    }
  }

  const config = {
    req: {
      body: {
        uploadType,
        blobName: `${fileDirectory}/${filename}`,
        containerName: 'customer-uploads'
      }
    },
    expectedRes: {
      status: 200,
      body: {
        location: outputFileLocation,
        mapConfig
      }
    }
  }

  switch (uploadType) {
    case DEVELOPER_METRIC_UPLOAD_TYPE:
    case CREDITS_PURCHASE_METRIC_UPLOAD_TYPE:
      config.metricData = metricData
      break

    default:
      config.mapConfig = mapConfig
      break
  }

  return config
}

const performValidMetricFileProcessingTest = async (fileExtension) => {
  await jest.isolateModulesAsync(async () => {
    const testConfig = buildConfig(fileExtension, 'metric-upload')
    blobStorageConnector.downloadStreamIfExists = jest.fn().mockImplementation(async () => {
      const readStream = fs.createReadStream('packages/azure-functions/ProcessTrustedFile/__mock-data__/metric-file/metric-4.0.2.xlsm')
      const readableStream = Readable.from(readStream)
      return {
        readableStreamBody: readableStream
      }
    })
    await processTrustedFile(getContext(), testConfig.req)

    expect(getContext().res.status).toEqual(200)
    expect(JSON.parse(getContext().res.body)).toBeDefined()
  })
}

const performDeveloperValidMetricFileProcessingTest = async (fileExtension) => {
  await jest.isolateModulesAsync(async () => {
    const testConfig = buildConfig(fileExtension, DEVELOPER_METRIC_UPLOAD_TYPE)
    blobStorageConnector.downloadStreamIfExists = jest.fn().mockImplementation(async () => {
      const readStream = fs.createReadStream('packages/azure-functions/ProcessTrustedFile/__mock-data__/metric-file/metric-4.0.2.xlsm')
      const readableStream = Readable.from(readStream)
      return {
        readableStreamBody: readableStream
      }
    })
    await processTrustedFile(getContext(), testConfig.req)

    expect(getContext().res.status).toEqual(200)
    expect(JSON.parse(getContext().res.body)).toBeDefined()
  })
}

const performCreditsValidMetricFileProcessingTest = async (fileExtension) => {
  await jest.isolateModulesAsync(async () => {
    const testConfig = buildConfig(fileExtension, CREDITS_PURCHASE_METRIC_UPLOAD_TYPE)
    blobStorageConnector.downloadStreamIfExists = jest.fn().mockImplementation(async () => {
      const readStream = fs.createReadStream('packages/azure-functions/ProcessTrustedFile/__mock-data__/metric-file/metric-4.0.2.xlsm')
      const readableStream = Readable.from(readStream)
      return {
        readableStreamBody: readableStream
      }
    })
    await processTrustedFile(getContext(), testConfig.req)

    expect(getContext().res.status).toEqual(200)
    expect(JSON.parse(getContext().res.body)).toBeDefined()
  })
}
