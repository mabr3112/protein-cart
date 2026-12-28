// A file or PDB lookup yields one result. Ignore messages already queued
// when the dialog closes or the user starts a different import.
export function readStructure(input, receive) {
  let worker = new Worker('./structure-worker.js', { type: 'module' })
  function cancel() {
    worker?.terminate()
    worker = null
  }
  function finish(data) {
    if (!worker) return
    cancel()
    receive(data)
  }
  worker.onmessage = ({ data }) => finish(data)
  worker.onerror = () => finish({ error: 'Could not read the file. Try a PDB or mmCIF file.' })
  worker.postMessage(input)
  return cancel
}
