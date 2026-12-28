import { parseStructure } from './structure.js'
import { download, drawRcsbCup, limit, randomProtein } from './rcsb.js'

// Large files can contain many models and water records. Keep scanning off
// the render thread so the lobby, audio and network heartbeat stay responsive.
self.onmessage = async ({ data }) => {
  try {
    if (data?.type === 'randomProtein') {
      self.postMessage(await randomProtein(data.exclude, Math.random, data.circuit))
      return
    }
    if (data?.type === 'randomCup') {
      await drawRcsbCup(progress => self.postMessage(progress), Math.random, data.redraw, data.circuit)
      return
    }
    const file = typeof data === 'string' ? await download(data) : data
    if (file.size > limit) throw new Error('Choose a file up to 64 MiB.')
    self.postMessage(parseStructure(await file.text()))
  } catch (e) {
    self.postMessage({ error: e.message })
  }
}
