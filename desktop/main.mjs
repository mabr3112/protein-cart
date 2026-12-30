import { app, BrowserWindow, dialog, Menu, powerSaveBlocker } from 'electron'
import { serve } from '../server.js'

let window
let game

function focusGame() {
  if (!window) return
  if (window.isMinimized()) window.restore()
  window.show()
  window.focus()
}

async function start() {
  await app.whenReady()
  Menu.setApplicationMenu(null)
  const publicUrl = process.env.PUBLIC_URL || undefined
  const port = Number(process.env.PORT ?? 18081)
  const local = !!publicUrl || process.argv.includes('--local')
  game = await serve({ port, local, publicUrl })
  const [origin] = game.urls
  // The host helper waits for this server to bind before forwarding traffic.
  console.log('Protein Cart  •  ' + origin)

  window = new BrowserWindow({
    title: 'Protein Cart', backgroundColor: '#0a1125', show: false,
    width: 1280, height: 800, minWidth: 720, minHeight: 480,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  })
  const contents = window.webContents
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', event => event.preventDefault())
  contents.on('will-attach-webview', event => event.preventDefault())
  contents.session.setPermissionRequestHandler((source, permission, reply) => {
    reply(source === contents && ['fullscreen', 'clipboard-sanitized-write'].includes(permission))
  })
  contents.on('before-input-event', (event, key) => {
    if (key.type === 'keyDown' && key.key === 'F11' && !key.isAutoRepeat) {
      event.preventDefault()
      window.setFullScreen(!window.isFullScreen())
    }
  })
  window.once('ready-to-show', focusGame)
  await window.loadURL(origin)
  powerSaveBlocker.start('prevent-app-suspension')
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', focusGame)
  app.on('window-all-closed', () => app.quit())
  app.on('will-quit', () => game?.close())
  start().catch(error => {
    const message = error.code === 'EADDRINUSE'
      ? 'Port ' + error.port + ' is already in use. Close the other host or choose another PORT.'
      : error.message
    dialog.showErrorBox('Protein Cart could not start', message)
    app.quit()
  })
}
