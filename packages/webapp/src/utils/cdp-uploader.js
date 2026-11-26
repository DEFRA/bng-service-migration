// SPIKE: CDP Uploader helpers. The parts every upload route would share.
import path from 'path'
import constants from './constants.js'
import { processErrorUpload } from './upload-error-handler.js'
import { isXSSVulnerable } from './html-sanitizer.js'
import { ThreatScreeningError, MalwareDetectedError } from '@defra/bng-errors-lib'

const uploaderUrl = () => process.env.CDP_UPLOADER_URL || 'http://localhost:7337'
const uploaderBucket = () => process.env.CDP_UPLOADER_BUCKET || 'bng-uploads'

const UPLOAD_ID_KEY = 'cdp-uploader-upload-id'
const UPLOAD_ERROR_KEY = 'cdp-uploader-error'

const mimeTypesForExtensions = {
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xlsm': 'application/vnd.ms-excel.sheet.macroEnabled.12'
}

// Called on the upload page's GET. Returns the URL the form must post to.
const initiateUpload = async (request, { redirect, uploadType, maxFileSize, fileExt }) => {
  const body = {
    redirect,
    s3Bucket: uploaderBucket(),
    s3Path: `${request.yar.id}/${uploadType}`,
    maxFileSize,
    metadata: { sessionId: request.yar.id, uploadType }
  }
  if (process.env.CDP_UPLOADER_SEND_MIME_TYPES === 'true' && fileExt) {
    body.mimeTypes = fileExt.map(ext => mimeTypesForExtensions[ext]).filter(Boolean)
  }
  const res = await fetch(`${uploaderUrl()}/initiate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'user-agent': 'bng-webapp' },
    body: JSON.stringify(body)
  })
  if (!res.ok) {
    throw new Error(`CDP Uploader /initiate failed: ${res.status} ${await res.text()}`)
  }
  const { uploadId, uploadUrl } = await res.json()
  request.yar.set(UPLOAD_ID_KEY, uploadId)
  return uploadUrl
}

const getUploadStatus = async uploadId => {
  const res = await fetch(`${uploaderUrl()}/status/${uploadId}`)
  if (!res.ok) {
    throw new Error(`CDP Uploader /status failed: ${res.status} ${await res.text()}`)
  }
  return res.json()
}

// Turns an uploader rejection (or a BNG check that fails after upload) into the
// Error the old code path would have thrown, so processErrorUpload can pick the
// route's existing message.
const toBngUploadError = file => {
  if (!file || !file.filename) return new Error(constants.uploadErrors.noFile)
  switch (file.errorCode) {
    case 'FILE_EMPTY': return new Error(constants.uploadErrors.emptyFile)
    case 'FILE_TOO_LARGE': return new Error(constants.uploadErrors.maximumFileSizeExceeded)
    case 'FILE_INVALID_TYPE': return new Error(constants.uploadErrors.unsupportedFileExt)
    case 'FILE_VIRUS': return new MalwareDetectedError(file.errorMessage)
    case 'FILE_UPLOAD_FAILED': return new ThreatScreeningError(file.errorMessage)
    default: return new Error(constants.uploadErrors.uploadFailure)
  }
}

// BNG's own checks that the uploader can't do for us (extension, XSS in filename).
const bngFileChecks = (file, fileExt) => {
  if (isXSSVulnerable(file.filename)) return new Error(constants.uploadErrors.uploadFailure)
  if (fileExt && !fileExt.includes(path.extname(file.filename.toLowerCase()))) {
    return new Error(constants.uploadErrors.unsupportedFileExt)
  }
  return null
}

// Reuses processErrorUpload's message mapping by giving it a fake `h` that
// returns the view context instead of rendering. A real helper would export the
// mapping instead.
const errorContextFor = (err, errorOptions) =>
  processErrorUpload({ ...errorOptions, err, h: { view: (_route, context) => context } }).err

// Called by the "checking your file" route. Returns one of:
//   { pending: true }                  still scanning
//   { error: [ ...view err array ] }   rejected; message as the old route would show
//   { file }                           ready; file = { location, filename, fileSize, fileType, s3Bucket }
const checkUpload = async (request, { fieldName, fileExt, errorOptions }) => {
  const uploadId = request.yar.get(UPLOAD_ID_KEY)
  if (!uploadId) {
    return { error: errorContextFor(new Error(constants.uploadErrors.uploadFailure), errorOptions) }
  }
  const status = await getUploadStatus(uploadId)
  request.logger.info(`CDP Uploader status for ${uploadId}: ${JSON.stringify(status)}`)

  if (status.metadata?.sessionId !== request.yar.id) {
    return { error: errorContextFor(new Error(constants.uploadErrors.uploadFailure), errorOptions) }
  }
  if (status.uploadStatus !== 'ready') {
    return { pending: true }
  }

  const file = status.form?.[fieldName]
  if (!file || file.fileStatus !== 'complete' || file.hasError) {
    return { error: errorContextFor(toBngUploadError(file), errorOptions) }
  }
  const bngError = bngFileChecks(file, fileExt)
  if (bngError) {
    // SPIKE: the file is already in S3 at this point; nothing deletes it.
    return { error: errorContextFor(bngError, errorOptions) }
  }

  request.yar.clear(UPLOAD_ID_KEY)
  return {
    file: {
      location: file.s3Key,
      s3Bucket: file.s3Bucket,
      filename: file.filename,
      fileSize: file.contentLength,
      fileType: file.contentType
    }
  }
}

const setUploadError = (request, err) => request.yar.set(UPLOAD_ERROR_KEY, err)
const getUploadError = request => request.yar.get(UPLOAD_ERROR_KEY, true)

// Minimal "checking your file" page: re-polls itself every 2 seconds.
const checkingView = (h, uploadPageUrl) => h.response(`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta http-equiv="refresh" content="2">
<title>Checking your file</title></head>
<body><h1>Checking your file</h1><p>This page will refresh automatically.</p>
<p><a href="${uploadPageUrl}">Upload a different file</a></p></body></html>`)

export {
  initiateUpload,
  getUploadStatus,
  checkUpload,
  setUploadError,
  getUploadError,
  checkingView
}
