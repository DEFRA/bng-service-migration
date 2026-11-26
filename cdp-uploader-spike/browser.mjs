// Drives real headless Chrome over the DevTools protocol (no chromedriver).
// Usage: node browser.mjs <debugPort> <file> [<file> ...]
const [,, port, ...files] = process.argv
const BNG = 'http://localhost:3000'

const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
const ws = new WebSocket(target.webSocketDebuggerUrl)
await new Promise(resolve => ws.addEventListener('open', resolve))
let id = 0
const pending = new Map()
const requests = []
ws.addEventListener('message', e => {
  const msg = JSON.parse(e.data)
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id) }
  if (msg.method === 'Network.requestWillBeSent' && msg.params.request.url.includes('upload-and-scan')) {
    requests.push(msg.params.request)
  }
})
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const i = ++id
  pending.set(i, m => m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result))
  ws.send(JSON.stringify({ id: i, method, params }))
})
const evaluate = async expr => (await send('Runtime.evaluate', { expression: expr, returnByValue: true })).result.value
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
const goto = async url => { await send('Page.navigate', { url }); await waitFor(() => true) }
const waitFor = async (cond, ms = 20000) => {
  const end = Date.now() + ms
  while (Date.now() < end) {
    await wait(300)
    try {
      if ((await evaluate('document.readyState')) === 'complete' && await cond()) return
    } catch { /* navigating */ }
  }
  throw new Error('timed out')
}

await send('Page.enable')
await send('Network.enable')
await goto(`${BNG}/signin`)
await goto(`${BNG}/land/new-registration`)

for (const file of files) {
  await goto(`${BNG}/land/upload-local-land-charge`)
  const action = await evaluate('document.querySelector("form").action')
  const { root } = await send('DOM.getDocument')
  const { nodeId } = await send('DOM.querySelector', { nodeId: root.nodeId, selector: 'input[type=file]' })
  await send('DOM.setFileInputFiles', { nodeId, files: [file] })
  requests.length = 0
  await evaluate('document.querySelector("#continue").click()')
  // wait until we've left the upload page and the checking page
  await waitFor(async () => {
    const href = await evaluate('location.href')
    return !href.includes('-checking') && !href.includes('7337') && requests.length > 0
  })
  const title = await evaluate('document.title')
  const error = await evaluate('document.querySelector(".govuk-error-message")?.innerText || null')
  const summary = await evaluate('document.querySelector(".govuk-summary-list__value")?.innerText || null')
  const uploadId = action.split('/').pop()
  const status = await (await fetch(`http://localhost:7337/status/${uploadId}`)).json()
  const f = status.form?.localLandChargeCertificate
  console.log(JSON.stringify({
    file: file.split('/').pop(),
    formAction: action,
    refererSentToUploader: requests[0]?.headers?.Referer,
    pageAfter: title,
    errorShown: error,
    checkPageValue: summary,
    uploaderSaw: f && { contentType: f.contentType, detectedContentType: f.detectedContentType, fileStatus: f.fileStatus, errorCode: f.errorCode }
  }))
}
ws.close()
await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`)
