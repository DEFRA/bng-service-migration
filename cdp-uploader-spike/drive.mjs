// Drives the real BNG pages + CDP Uploader like a browser would.
// Usage: node drive.mjs <case>   cases: clean virus empty wrongtype nofile toolarge all
const BNG = 'http://localhost:3000'
const cookies = new Map()

const saveCookies = res => {
  for (const c of res.headers.getSetCookie()) {
    const [pair] = c.split(';')
    const i = pair.indexOf('=')
    cookies.set(pair.slice(0, i), pair.slice(i + 1))
  }
}
const cookieHeader = () => [...cookies].map(([k, v]) => `${k}=${v}`).join('; ')

// Fetch with manual redirects; only sends BNG cookies to BNG (uploader is another origin).
const go = async (url, opts = {}, maxHops = 20) => {
  let res
  for (let hop = 0; hop < maxHops; hop++) {
    const isBng = url.startsWith(BNG)
    res = await fetch(url, {
      ...opts,
      redirect: 'manual',
      headers: { ...(opts.headers || {}), ...(isBng ? { cookie: cookieHeader() } : {}) }
    })
    if (isBng) saveCookies(res)
    const loc = res.headers.get('location')
    if (res.status >= 300 && res.status < 400 && loc) {
      const next = new URL(loc, url).toString()
      console.log(`  ${opts.method || 'GET'} ${url} -> ${res.status} ${next}`)
      url = next
      opts = { headers: { referer: url } }
      continue
    }
    // "Checking your file" page refreshes itself
    const body = await res.text()
    if (/http-equiv="refresh"/.test(body)) {
      console.log(`  GET ${url} -> ${res.status} "Checking your file" (refresh)`)
      await new Promise(resolve => setTimeout(resolve, 2000))
      opts = { headers: { referer: url } }
      continue
    }
    return { res, body, url }
  }
  throw new Error('too many hops')
}

const multipart = (field, filename, contentType, content) => {
  const boundary = '----spike' + Math.random().toString(16).slice(2)
  const head = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${field}"; filename="${filename}"\r\nContent-Type: ${contentType}\r\n\r\n`)
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`)
  return { body: Buffer.concat([head, content, tail]), type: `multipart/form-data; boundary=${boundary}` }
}

const errorText = html => {
  const m = html.match(/govuk-error-message[^>]*>([\s\S]*?)<\/p>/)
  return m ? m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() : null
}
const title = html => (html.match(/<title>([\s\S]*?)<\/title>/) || [])[1]?.replace(/\s+/g, ' ').trim()

const login = async () => {
  await go(`${BNG}/signin`)
  await go(`${BNG}/land/new-registration`)
}

const files = {
  clean: ['local-land-charge-certificate.pdf', 'application/pdf', Buffer.from('%PDF-1.4\nspike test file\n')],
  virus: ['virus-certificate.pdf', 'application/pdf', Buffer.from('%PDF-1.4\npretend virus\n')],
  empty: ['empty-certificate.pdf', 'application/pdf', Buffer.alloc(0)],
  wrongtype: ['notes.txt', 'text/plain', Buffer.from('just some text\n')],
  wrongtypeOctet: ['notes.txt', 'application/octet-stream', Buffer.from('just some text\n')],
  docxOctet: ['certificate.docx', 'application/octet-stream', Buffer.from('PK pretend docx\n')],
  nofile: ['', 'application/octet-stream', Buffer.alloc(0)],
  toolarge: ['huge-certificate.pdf', 'application/pdf', Buffer.alloc(50 * 1024 * 1024 + 1, 'a')]
}

const runCase = async name => {
  console.log(`\n=== ${name} ===`)
  const page = await go(`${BNG}/land/upload-local-land-charge`)
  const action = page.body.match(/<form method="post" action="([^"]+)"/)?.[1]
  console.log(`  upload page "${title(page.body)}", form action: ${action}`)
  const uploadId = action.split('/').pop()
  const [filename, type, content] = files[name]
  const mp = multipart('localLandChargeCertificate', filename, type, content)
  const start = Date.now()
  const result = await go(action, {
    method: 'POST',
    headers: { 'content-type': mp.type, referer: page.url },
    body: mp.body
  })
  console.log(`  finished at ${result.url} (${result.res.status}) after ${Date.now() - start} ms, page "${title(result.body)}"`)
  console.log(`  error shown: ${errorText(result.body)}`)
  const status = await (await fetch(`http://localhost:7337/status/${uploadId}`)).json()
  console.log(`  uploader status: ${JSON.stringify(status)}`)
  return result
}

const afterClean = async result => {
  const m = result.body.match(/govuk-summary-list__value[^>]*>([\s\S]*?)<\/dd>/g)
  console.log('  check page summary values:', m?.map(s => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()))
  const dl = await fetch(`${BNG}/land/download-local-land-charge-file`, { headers: { cookie: cookieHeader() }, redirect: 'manual' })
  console.log(`  download: ${dl.status} ${dl.headers.get('content-disposition')} body: ${(await dl.text()).slice(0, 80)}`)
  const next = await go(`${BNG}/land/check-local-land-charge-file`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', referer: result.url },
    body: 'checkLocalLandCharge=yes'
  })
  console.log(`  after "yes" on check page: ${next.url} "${title(next.body)}"`)
  const tasks = next.body.match(/id="add-local-land-charge-search-certificate-status"[^>]*>([^<]*)</)
  console.log(`  task list status for local land charge: ${tasks?.[1]?.trim()}`)
  console.log(`  session id cookie: ${[...cookies.keys()].join(', ')}`)
}

const which = process.argv[2] || 'all'
await login()
const cases = which === 'all' ? ['nofile', 'empty', 'wrongtype', 'virus', 'toolarge', 'clean'] : which.split(',')
for (const c of cases) {
  const r = await runCase(c)
  if (c === 'clean' || c === 'docxOctet') await afterClean(r)
}
