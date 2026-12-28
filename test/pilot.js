// Test-only driver. The live game has no steering input for human seats
// other than the keys sent by their browser.
import { jumpTime, KEY } from '../public/race.js'

export function steer(track, p) {
  const look = 12 + p.v * 0.21
  const road = track.sample(p.d + look, 'heading') - track.sample(p.d, 'heading')
  const target = Math.atan2(track.section(p.d + look).offset - p.x, look)
  const error = target + road * 0.44 - p.yaw - p.turn * 0.095
  let keys = Math.abs(error) < 0.075 || p.fall ? 0 : error > 0 ? KEY.RIGHT : KEY.LEFT
  if (!p.recovery && !p.fall) {
    const reach = p.v * Math.cos(p.yaw) * jumpTime(p) * 0.55
    for (const o of track.itemsBetween(p.d, p.d + reach)) if (o.overGap) keys |= KEY.JUMP
  }
  return keys
}

// Exercise keydown and keyup through the browser all the way to the finish.
export async function pilot(page, race, driver, running = () => !race.done) {
  let held = ''
  while (running() && !driver.finish && !page.isClosed()) {
    const key = steer(race.track, driver)
    const next = key & KEY.RIGHT ? 'ArrowRight' : key & KEY.LEFT ? 'ArrowLeft' : ''
    if (key & KEY.JUMP) await page.keyboard.press('Space')
    if (held !== next) {
      if (held) await page.keyboard.up(held)
      if (next) await page.keyboard.down(next)
      held = next
    }
    await page.waitForTimeout(68)
  }
  if (held && !page.isClosed()) await page.keyboard.up(held)
}
