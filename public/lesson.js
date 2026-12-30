import { KEY } from './race.js'
import { formatTime } from './client-race.js'

const $ = id => document.getElementById(id)
const touchLabels = {
  gas: 'Go', brake: 'Brake', left: '←', right: '→', drift: 'Drift', jump: 'Jump',
  slam: 'Slam', boost: '⚡', fire: 'O₂', drop: 'Item',
}

function instruction(node, text, settings, highlight = false) {
  const touch = document.body.classList.contains('touch')
  node.replaceChildren()
  for (const [i, token] of text.split(/\[(\w+)\]/).entries()) {
    if (i % 2 === 0) {
      node.append(token)
      continue
    }
    const key = document.createElement('kbd')
    const action = token === 'slam' ? 'jump' : token
    if (touch) {
      key.textContent = touchLabels[token]
      if (highlight) {
        const mask = KEY[action.toUpperCase()]
        document.querySelector(`#touch [data-key="${mask}"]`).classList.add('practiceKey')
      }
    } else {
      key.dataset.bind = action
      key.textContent = settings.keyLabel(action)
    }
    node.append(key)
  }
}

function clearKeys() {
  for (const button of document.querySelectorAll('#touch .practiceKey')) button.classList.remove('practiceKey')
}

export function hideLesson() {
  $('lesson').close()
  $('practiceHint').hidden = true
  clearKeys()
}

export function showLesson(race, settings) {
  const { lesson, index, count, retry } = race
  $('practiceHint').hidden = true
  clearKeys()
  $('lessonStep').textContent = lesson ? (retry ? 'Try again' : 'Tutorial') + ' · ' + (index + 1) + ' / ' + count : 'Finish'
  $('lessonTitle').textContent = lesson?.title ?? 'Tutorial complete'
  $('lessonHeader').querySelector('use').setAttribute('href', '#ic-' + (lesson?.icon ?? 'flag'))
  $('lessonProgress').replaceChildren(...Array.from({ length: count }, (_, i) => {
    const bar = document.createElement('i')
    bar.className = i < index ? 'past' : i === index ? 'current' : ''
    return bar
  }))
  if (lesson) instruction($('lessonText'), lesson.text, settings)
  else {
    const place = ['1st', '2nd', '3rd', '4th'][race.place - 1]
    $('lessonText').textContent = 'You finished ' + place + ' of ' + race.racers.length + ' in ' + formatTime(race.driver.finish) + '.'
  }
  $('lessonOK').textContent = lesson ? 'OK' : 'Main menu'
  $('lessonSkip').hidden = !retry
  $('lessonExit').hidden = !lesson
  $('lessonReplay').hidden = !!lesson
  if (!$('lesson').open) $('lesson').showModal()
  $('lessonOK').focus({ preventScroll: true })
}

export function showHint(race, settings) {
  const box = $('practiceHint')
  const hint = race.hint
  if (!hint) return
  if (!box.hidden && box.dataset.hint === hint) return
  box.hidden = false
  box.dataset.hint = hint
  box.classList.toggle('passed', race.passed)
  box.classList.toggle('ready', race.jumpNow)
  $('practiceStep').textContent = (race.index + 1) + ' / ' + race.count
  clearKeys()
  instruction($('practiceAction'), hint, settings, !race.passed)
}
