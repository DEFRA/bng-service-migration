import fs from 'fs'
const [,, sessionFile, worktreeSrc] = process.argv
const { getFile } = await import(`${worktreeSrc}/utils/shared-application.js`)
const { default: constants } = await import(`${worktreeSrc}/utils/constants.js`)
const store = JSON.parse(fs.readFileSync(sessionFile, 'utf8'))
const session = { get: k => store[k] ?? null }
const k = constants.redisKeys
console.log(JSON.stringify(getFile(session, k.LOCAL_LAND_CHARGE_FILE_TYPE, k.LOCAL_LAND_CHARGE_FILE_SIZE, k.LOCAL_LAND_CHARGE_LOCATION, false), null, 2))
