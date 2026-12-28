import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Hud } from '../public/client-race.js'
import { jets } from '../public/race.js'
import { rockets } from '../public/rocket.js'
import { Sound, raceEffects } from '../public/sound.js'

test('Each jet uses its selected motor loop and a separate boost recording', () => {
  assert.deepEqual(Object.fromEntries(jets.map(({ name }, i) => [name, rockets[i].motor.file])), {
    'Ion Comet': '01-big-block', 'Solar Flare': '01-big-block',
    'Plasma Twin': '02-singularity', 'Pulse Trio': '02-singularity',
    'Vortex Ring': '04-earthmover', Ironclad: '04-earthmover',
  })
  for (const { file, motor } of rockets) {
    assert.ok(readFileSync('public/assets/rockets/' + file + '.mp3').length)
    assert.equal(readFileSync('public/assets/engines/' + motor.file + '.wav').toString('ascii', 8, 12), 'WAVE')
  }
})

test('The race loads the seven selected gallery takes', () => {
  assert.deepEqual(raceEffects, {
    blast: '01b-implosion', megaWarn: '02a-bulkhead', hit: '03a-hull-strike', box: '04c-flux-key',
    fire: '05b-ion-lance', mega: '06a-mass-driver', tele: '07b-event-horizon',
  })
  for (const file of Object.values(raceEffects)) {
    assert.ok(readFileSync('public/assets/effects/' + file + '.mp3')
      .equals(readFileSync('theme_preview/overdrive/effects/sounds/' + file + '.mp3')), file)
  }
})

test('Bulkhead follows time to impact, can enter late and stops on a dodge', () => {
  const sound = new Sound(true)
  sound.ctx = { state: 'running', currentTime: 0 }
  sound.samples.megaWarn = { duration: 1.35 }
  const starts = [], stops = []
  sound.sample = (name, offset) => {
    starts.push([name, offset])
    return { offset }
  }
  sound.silence = voice => { stops.push(voice.offset); sound.alarm = null }
  for (let i = 0; i < 22; i++) {
    sound.ctx.currentTime = i / 20
    sound.incoming(1.35 - sound.ctx.currentTime, true)
  }
  assert.deepEqual(starts, [['megaWarn', 0]])
  sound.incoming(0)
  assert.deepEqual(stops, [0])
  sound.incoming(.35, true)
  assert.deepEqual(starts[1], ['megaWarn', 1])
  sound.incoming(.95, true)
  assert.equal(stops[1], 1)
  assert.ok(Math.abs(starts[2][1] - .4) < 1e-8)
  sound.levels.action = 0
  sound.incoming(.9, true)
  assert.equal(sound.alarm, null)
  assert.equal(starts.length, 3)
})

function hear(id, focus, events, target = {}) {
  const calls = []
  const race = { id, focus, racers: [{ id: 1, ...target }, { id: 2 }], time: 23 }
  const sound = {
    play(name) { calls.push(name) },
    incoming(eta, mega) { if (eta && mega) calls.push('alarm') },
  }
  Hud.prototype.events.call({ race, sound, roll() {} }, events)
  return calls
}

test('A point-blank blast plays once for each listener and warns only the target', () => {
  const events = [['megaWarn', 1, 2], ['blast', 1, 2], ['blast', 2, 2]]
  assert.deepEqual(hear(1, 1, events), ['alarm', 'blast'])
  assert.deepEqual(hear(2, 2, events), ['blast'])
  assert.deepEqual(hear(3, 1, events), ['blast'])
  assert.deepEqual(hear(3, 3, events), [])
})

test('Armor silences alarms only for shots it will absorb', () => {
  const warning = [['megaWarn', 1, 2]]
  assert.deepEqual(hear(1, 1, [...warning, ['armorBlock', 1]], { testosterone: 1 }), ['armorBlock'])
  assert.deepEqual(hear(1, 1, warning, { testosterone: 1, megaIncoming: 0.6 }), [])
  assert.deepEqual(hear(1, 1, warning, { testosterone: 0.4, megaIncoming: 0.6 }), ['alarm'])
})

test('A shield shattering sounds once on the affected kart and for its spectator', () => {
  const events = [['shatter', 1, 0]]
  assert.deepEqual(hear(1, 1, events), ['shatter'])
  assert.deepEqual(hear(2, 2, events), [])
  assert.deepEqual(hear(3, 1, events), ['shatter'])
})

test('Breaking a wall plays the mega impact at a deeper pitch without detuning other shots', () => {
  const sound = new Sound(true)
  sound.ctx = {}
  sound.samples.blast = {}
  sound.sample = event => ({ event, source: { playbackRate: { value: 1 } } })
  const wall = sound.play('wallBreak')
  assert.equal(wall.event, 'blast')
  assert.ok(wall.source.playbackRate.value < 1)
  assert.equal(sound.play('blast').source.playbackRate.value, 1)
})

test('Box rewards share a pickup sound and tele-shot phases reach both racers', () => {
  assert.deepEqual(hear(1, 1, [['box', 1, 'heme'], ['box', 1, 'triple']]), ['box', 'box'])
  const events = [['use', 2, 'tele'], ['teleLock', 1, 2], ['plunge', 1, 2], ['teleBlast', 1, 2]]
  assert.deepEqual(hear(1, 1, events), ['teleLock', 'plunge', 'teleBlast'])
  assert.deepEqual(hear(2, 2, events), ['tele', 'teleLock', 'plunge', 'teleBlast'])
  assert.deepEqual(hear(3, 3, events), [])
})
