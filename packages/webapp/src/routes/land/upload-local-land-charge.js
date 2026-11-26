import { buildConfig } from '../../utils/build-upload-config.js'
import constants from '../../utils/constants.js'
import { uploadFile } from '../../utils/upload.js'
import { generatePayloadOptions } from '../../utils/generate-payload-options.js'
import { processErrorUpload } from '../../utils/upload-error-handler.js'
import { deleteBlobFromContainersWithCheck } from '../../utils/azure-storage.js'
import { getNextStep } from '../../journey-validation/task-list-generator.js'
import { initiateUpload, checkUpload, setUploadError, getUploadError, checkingView } from '../../utils/cdp-uploader.js'

const LOCAL_LAND_CHARGE_ID = '#localLandCharge'
// SPIKE: CDP Uploader
const CHECKING_PATH = `${constants.routes.UPLOAD_LOCAL_LAND_CHARGE}-checking`
const FILE_NAME_KEY = 'local-land-charge-file-name'
const maxFileSize = () => parseInt(process.env.MAX_GEOSPATIAL_LAND_BOUNDARY_UPLOAD_MB) * 1024 * 1024
const errorOptions = () => ({
  route: constants.views.UPLOAD_LOCAL_LAND_CHARGE,
  elementID: LOCAL_LAND_CHARGE_ID,
  noFileErrorMessage: 'Select a local land charge search certificate file',
  maximumFileSize: process.env.MAX_GEOSPATIAL_LAND_BOUNDARY_UPLOAD_MB
})

async function processSuccessfulUpload (result, request, h) {
  const blobPath = result.config.blobConfig.blobName
  const previousBlobPath = request.yar.get(constants.redisKeys.LOCAL_LAND_CHARGE_LOCATION, true)
  await deleteBlobFromContainersWithCheck(blobPath, previousBlobPath)
  request.yar.set(constants.redisKeys.LOCAL_LAND_CHARGE_LOCATION, blobPath)
  request.yar.set(constants.redisKeys.LOCAL_LAND_CHARGE_FILE_SIZE, result.fileSize)
  request.yar.set(constants.redisKeys.LOCAL_LAND_CHARGE_FILE_TYPE, result.fileType)
  request.logger.info(`${new Date().toUTCString()} Received legal and search data for ${result.config.blobConfig.blobName.substring(result.config.blobConfig.blobName.lastIndexOf('/') + 1)}`)
  return getNextStep(request, h)
}

const handlers = {
  get: async (request, h) => {
    // SPIKE: was `return h.view(constants.views.UPLOAD_LOCAL_LAND_CHARGE)`
    const uploadUrl = await initiateUpload(request, {
      redirect: CHECKING_PATH,
      uploadType: constants.uploadTypes.LOCAL_LAND_CHARGE_UPLOAD_TYPE,
      maxFileSize: maxFileSize(),
      fileExt: constants.localLandChargeFileExt
    })
    return h.view(constants.views.UPLOAD_LOCAL_LAND_CHARGE, { uploadUrl, err: getUploadError(request) })
  },
  // SPIKE: the uploader redirects the browser here after it has the file.
  checking: async (request, h) => {
    const result = await checkUpload(request, {
      fieldName: 'localLandChargeCertificate',
      fileExt: constants.localLandChargeFileExt,
      errorOptions: errorOptions()
    })
    if (result.pending) {
      return checkingView(h, constants.routes.UPLOAD_LOCAL_LAND_CHARGE)
    }
    if (result.error) {
      setUploadError(request, result.error)
      return h.redirect(constants.routes.UPLOAD_LOCAL_LAND_CHARGE)
    }
    // Same session keys as processSuccessfulUpload, plus the filename (the S3 key doesn't end with it)
    const { file } = result
    request.yar.set(constants.redisKeys.LOCAL_LAND_CHARGE_LOCATION, file.location)
    request.yar.set(constants.redisKeys.LOCAL_LAND_CHARGE_FILE_SIZE, file.fileSize)
    request.yar.set(constants.redisKeys.LOCAL_LAND_CHARGE_FILE_TYPE, file.fileType)
    request.yar.set(FILE_NAME_KEY, file.filename)
    request.logger.info(`${new Date().toUTCString()} Received legal and search data for ${file.filename} at s3://${file.s3Bucket}/${file.location}`)
    // getNextStep looks the task up by request.path, so pretend we're the upload page
    return getNextStep(Object.create(request, { path: { value: constants.routes.UPLOAD_LOCAL_LAND_CHARGE } }), h)
  },
  post: async (request, h) => {
    const config = buildConfig({
      sessionId: request.yar.id,
      uploadType: constants.uploadTypes.LOCAL_LAND_CHARGE_UPLOAD_TYPE,
      fileExt: constants.localLandChargeFileExt,
      maxFileSize: parseInt(process.env.MAX_GEOSPATIAL_LAND_BOUNDARY_UPLOAD_MB) * 1024 * 1024
    })

    try {
      const result = await uploadFile(request.logger, request, config)
      return processSuccessfulUpload(result, request, h)
    } catch (err) {
      request.logger.error(`${new Date().toUTCString()} Problem uploading file ${err}`)
      return processErrorUpload({
        err,
        h,
        route: constants.views.UPLOAD_LOCAL_LAND_CHARGE,
        elementID: LOCAL_LAND_CHARGE_ID,
        noFileErrorMessage: 'Select a local land charge search certificate file',
        maximumFileSize: process.env.MAX_GEOSPATIAL_LAND_BOUNDARY_UPLOAD_MB
      })
    }
  }
}

export default [{
  method: 'GET',
  path: constants.routes.UPLOAD_LOCAL_LAND_CHARGE,
  handler: handlers.get
},
{
  method: 'POST',
  path: constants.routes.UPLOAD_LOCAL_LAND_CHARGE,
  handler: handlers.post,
  options:
    generatePayloadOptions(
      LOCAL_LAND_CHARGE_ID,
      process.env.MAX_GEOSPATIAL_LAND_BOUNDARY_UPLOAD_MB,
      constants.views.UPLOAD_LOCAL_LAND_CHARGE
    )
},
{
  // SPIKE
  method: 'GET',
  path: CHECKING_PATH,
  handler: handlers.checking,
  options: { app: { saveApplicationSession: true } }
}]
