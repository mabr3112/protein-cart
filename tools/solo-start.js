// Check before importing the game. Only this starting tab may reload.
async function checkRelease() {
  const workers = navigator.serviceWorker
  if (!workers) return false
  const previous = workers.controller
  const registration = await workers.register('./offline.js', { updateViaCache: 'none' })
  if (!previous) return false

  await registration.update()
  const next = registration.installing || registration.waiting || registration.active
  if (next && next !== previous) {
    await new Promise(resolve => {
      function changed() {
        if (next.state === 'activated' || next.state === 'redundant') {
          next.removeEventListener('statechange', changed)
          resolve()
        }
      }
      next.addEventListener('statechange', changed)
      changed()
    })
  }
  return workers.controller !== previous
}

if (await checkRelease().catch(error => console.warn('Using available game', error))) location.reload()
else await import('./main.js')
