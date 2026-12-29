import { checkedCourse, MAX_TRACK_BYTES } from './course.js'

const FORMAT = 'protein-cart-track'
// Older games would silently drive a lap as a sprint. Keep v1 for sprints.
const version = course => course?.route ? 2 : 1

// Keep the original IndexedDB key for opening and deleting pre-swap tracks.
export const savedTheme = id => id === 'silent-belt' ? 'mitochondrion' : id

// Persist just the recipe for rebuilding the road, including the resolved sky
// even on a built-in course. Never save a raw structure, room or race state.
function savedCourse(course) {
  if (course?.theme === undefined) throw new Error('This track is missing its theme.')
  return checkedCourse({ ...course, theme: savedTheme(course.theme) })
}

export function trackJSON(course) {
  return JSON.stringify({ format: FORMAT, version: version(course), course: savedCourse(course) })
}

export async function readTrackFile(file) {
  if (file.size > MAX_TRACK_BYTES) throw new Error('Track files must be 2 MiB or smaller.')
  let data
  try { data = JSON.parse(await file.text()) } catch { /* report the same error for non-track files */ }
  if (data?.format !== FORMAT) throw new Error('Choose a Protein Cart track file (.pc-track.json).')
  if (data.version !== version(data.course)) throw new Error('This game cannot read that track file version.')
  return savedCourse(data.course)
}

export function downloadTrack(course) {
  const blob = new Blob([trackJSON(course)], { type: 'application/json' })
  const link = document.createElement('a')
  const name = course.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'track'
  link.download = name + '-' + course.theme + '.pc-track.json'
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

// Each operation uses a short transaction. List only keys so a big library
// never loads every Cα trace. An atomic add prevents overwrites across tabs.
async function transaction(mode, operation) {
  try {
    return await new Promise((resolve, reject) => {
      const open = indexedDB.open('protein-cart', 1)
      open.onupgradeneeded = () => open.result.createObjectStore('tracks', { keyPath: ['name', 'theme'] })
      open.onerror = () => reject(open.error)
      open.onsuccess = () => {
        const db = open.result
        try {
          const tx = db.transaction('tracks', mode)
          const request = operation(tx.objectStore('tracks'))
          tx.oncomplete = () => resolve(request.result)
          tx.onabort = () => reject(tx.error)
        } catch (error) {
          reject(error)
        } finally {
          db.close()
        }
      }
    })
  } catch (error) {
    if (error?.name === 'ConstraintError') throw new Error('That name and theme are already saved. Rename this copy.')
    if (error?.name === 'QuotaExceededError') throw new Error('Browser storage is full. Download the track to keep it.')
    throw new Error('Browser storage unavailable. You can still open and download track files.')
  }
}

export const listTracks = () => transaction('readonly', store => store.getAllKeys())
export const removeTrack = key => transaction('readwrite', store => store.delete(key))
export function saveTrack(course) {
  const record = savedCourse(course)
  return transaction('readwrite', store => store.add(record))
}

export async function loadTrack(key) {
  const course = await transaction('readonly', store => store.get(key))
  if (!course) throw new Error('This track is no longer saved in this browser.')
  return savedCourse(course)
}
