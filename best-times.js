import { createHash } from 'node:crypto'
import { readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { courses } from './public/circuits.js'

const MAX_TIMES = 5
// Anyone can import any path. The library's own courses do not count.
const MAX_IMPORTS = 300

const shapes = new WeakMap()
let library

// Names are typed by hand, so a course is known by its shape instead. The
// same residues always lead to the same list, and a fake one gets its own.
function shapeOf(course) {
  if (!shapes.has(course)) {
    const { ca, helices, sheets, traits, route } = course
    shapes.set(course, createHash('sha256').update(JSON.stringify([ca, helices, sheets, traits, route])).digest('hex').slice(0, 24))
  }
  return shapes.get(course)
}

// Themes have their own hazards and pickups, and some change the speed.
export const raceKey = ({ course, theme, speed, level }) => [shapeOf(course), theme, speed, level].join('-')

// What the lists need to know about a race. A copy of a library course from
// the PDB counts as the original.
export function describeRace({ course, theme, speed, level }) {
  library ??= new Map(courses.map(course => [shapeOf(course), course]))
  const original = library.get(shapeOf(course))
  const { name, pdb } = original || course
  const key = raceKey({ course, theme, speed, level })
  return { key, name, pdb, circuit: !!course.route, theme, speed, level, builtin: !!original }
}

export function parseTimes(text) {
  const { nextId, lists } = JSON.parse(text)
  const valid = Number.isInteger(nextId) && lists.every(({ key, times }) => typeof key === 'string' &&
    times.every(({ id, name, time }) => Number.isInteger(id) && typeof name === 'string' && Number.isFinite(time)))
  if (!valid) throw new Error('This is not a list of best times.')
  return { nextId, lists: new Map(lists.map(list => [list.key, list])) }
}

// The five best times for each course, race speed and track level. One small
// file is enough, since only this process adds to it.
export class BestTimes {
  constructor(file) {
    this.file = file
    this.nextId = 1
    this.lists = new Map()
    this.refresh()
  }

  modified() {
    return statSync(this.file, { throwIfNoEntry: false })?.mtimeMs ?? 0
  }

  // The owner may remove entries while the game is running.
  refresh() {
    let modified, text = '{"nextId":1,"lists":[]}'
    try {
      modified = this.modified()
      if (modified && modified !== this.loaded) text = readFileSync(this.file, 'utf8')
      this.locked = false
    } catch (error) {
      // Leave a file alone that is only out of reach, and try again later.
      if (!this.locked) console.error('Could not read the best times.', error.message)
      this.locked = true
      return
    }
    if (modified === this.loaded) return
    this.loaded = modified
    try {
      Object.assign(this, parseTimes(text))
    } catch (error) {
      console.error('Best times start over. The damaged file is kept as ' + this.file + '.broken', error.message)
      try { renameSync(this.file, this.file + '.broken') } catch {}
      this.nextId = 1
      this.lists = new Map()
    }
  }

  // A crash can only ever leave the old or the new file behind.
  save() {
    if (this.locked) return false
    try {
      const next = this.file + '.new'
      writeFileSync(next, JSON.stringify({ nextId: this.nextId, lists: [...this.lists.values()] }, null, 1))
      renameSync(next, this.file)
      this.loaded = this.modified()
      return true
    } catch (error) {
      console.error('Could not save the best times.', error.message)
      return false
    }
  }

  top(key) {
    this.refresh()
    return this.lists.get(key)?.times.map(({ name, time, date }) => ({ name, time, date })) || []
  }

  // Each name holds one place, so a single racer cannot fill the list.
  add(race, results) {
    this.refresh()
    const { key } = race, list = this.lists.get(key) || { ...race, times: [] }
    let times = list.times
    for (const { name, time } of results) {
      const old = times.find(entry => entry.name === name)
      if (old && old.time <= time) continue
      times = [...times.filter(entry => entry !== old), { name, time, date: new Date().toISOString().slice(0, 10) }]
    }
    times = [...times].sort((a, b) => a.time - b.time).slice(0, MAX_TIMES)
    if (times.length === list.times.length && times.every((entry, i) => entry === list.times[i])) return
    for (const entry of times) entry.id ??= this.nextId++
    // The latest lists come last, so the oldest import makes room.
    this.lists.delete(key)
    this.lists.set(key, { ...list, times })
    const imports = [...this.lists.values()].filter(list => !list.builtin)
    if (imports.length > MAX_IMPORTS) this.lists.delete(imports[0].key)
    this.save()
  }

  remove(ids) {
    this.refresh()
    let removed = 0
    for (const [key, list] of this.lists) {
      const times = list.times.filter(({ id }) => !ids.includes(id))
      removed += list.times.length - times.length
      if (times.length) list.times = times
      else this.lists.delete(key)
    }
    if (removed && !this.save()) throw new Error('Nothing was removed.')
    return removed
  }
}
