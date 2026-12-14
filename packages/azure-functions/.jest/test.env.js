/*
 * CDP Migration
 * Changes: removed stray commas; added POSTGRES_BNG_USER_PASSWORD for the
 *   database tests
 */
process.env.AZURE_STORAGE_ACCOUNT='devstoreaccount1'
process.env.AZURE_STORAGE_ACCESS_KEY='Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw=='
process.env.AZURE_BLOB_SERVICE_URL='http://127.0.0.1:10000/devstoreaccount1'
process.env.AZURE_QUEUE_SERVICE_URL='http://127.0.0.1:10001/devstoreaccount1'
process.env.POSTGRES_HOST='localhost'
process.env.POSTGRES_USER='postgres'
process.env.POSTGRES_PASSWORD='postgres'
process.env.POSTGRES_DATABASE='bng'
process.env.POSTGRES_PORT='5433'
process.env.POSTGRES_SSL_MODE=''
// The migrations need it to create bng_user, when database tests apply them
process.env.POSTGRES_BNG_USER_PASSWORD='bng'
process.env['AzureWebJobs.ClearApplicationSession.Disabled']='true'
process.env['AzureWebJobs.SendExpiringApplicationSessionNotification.Disabled']='true'
process.env["AzureWebJobs.SendSavedApplicationSessionNotification.Disabled"]="true"
process.env["AzureWebJobs.WarnOfExpringApplicationSessions.Disabled"]="true"