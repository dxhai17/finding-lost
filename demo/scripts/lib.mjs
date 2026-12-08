import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

export const DEMO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const WORK_DIR = path.join(DEMO_DIR, 'work')
export const AUDIO_DIR = path.join(WORK_DIR, 'audio')
export const OUTPUT_DIR = path.join(DEMO_DIR, 'output')

export const VIEWPORT = { width: 1280, height: 720 }

export function ensureDirs() {
  for (const dir of [WORK_DIR, AUDIO_DIR, OUTPUT_DIR]) fs.mkdirSync(dir, { recursive: true })
}

// Đọc demo/.env (KEY=VALUE), biến môi trường thật của shell được ưu tiên
export function loadConfig() {
  const envPath = path.join(DEMO_DIR, '.env')
  const fileValues = {}
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
      if (match && !line.trim().startsWith('#')) fileValues[match[1]] = match[2]
    }
  }
  const get = (key, fallback = '') => process.env[key] ?? fileValues[key] ?? fallback

  return {
    baseUrl: get('DEMO_BASE_URL', 'https://finding-lost.vercel.app').replace(/\/+$/, ''),
    admin: { email: get('DEMO_ADMIN_EMAIL'), password: get('DEMO_ADMIN_PASSWORD') },
    user: { email: get('DEMO_USER_EMAIL'), password: get('DEMO_USER_PASSWORD') },
    voice: get('DEMO_VOICE', 'vi-VN-NamMinhNeural'),
    rate: get('DEMO_RATE', '+0%'),
    submit: get('DEMO_SUBMIT', '0') === '1',
    headless: get('DEMO_HEADLESS', '1') !== '0',
    zoom: Number(get('DEMO_ZOOM', '1.5')),
    videoOffset: Number(get('DEMO_VIDEO_OFFSET', '0')),
    burnSubs: get('DEMO_BURN_SUBS', '0') === '1',
  }
}

export function run(cmd, args, options = {}) {
  const result = spawnSync(cmd, args, { encoding: 'utf8', ...options })
  if (result.status !== 0) {
    throw new Error(`${cmd} ${args.slice(0, 4).join(' ')} ... lỗi:\n${result.stderr || result.stdout}`)
  }
  return result.stdout
}

export function audioDuration(file) {
  const out = run('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file,
  ])
  return Number(out.trim())
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export function formatSrtTime(seconds) {
  const ms = Math.max(0, Math.round(seconds * 1000))
  const h = String(Math.floor(ms / 3600000)).padStart(2, '0')
  const m = String(Math.floor((ms % 3600000) / 60000)).padStart(2, '0')
  const s = String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')
  const r = String(ms % 1000).padStart(3, '0')
  return `${h}:${m}:${s},${r}`
}

// ---------------------------------------------------------------------------
// Con trỏ chuột giả + hiệu ứng bấm (Playwright recordVideo không ghi được con trỏ thật)
// ---------------------------------------------------------------------------
export const CURSOR_INIT_SCRIPT = `
(() => {
  if (window.__demoCursorInstalled) return
  window.__demoCursorInstalled = true

  const install = () => {
    if (document.getElementById('__demo-cursor')) return
    const style = document.createElement('style')
    style.textContent = \`
      #__demo-cursor { position: fixed; left: 0; top: 0; width: 28px; height: 28px; z-index: 2147483647;
        pointer-events: none; transform: translate(-3px, -2px); transition: none; filter: drop-shadow(0 2px 3px rgba(0,0,0,.35)); }
      .__demo-ripple { position: fixed; z-index: 2147483646; pointer-events: none; width: 14px; height: 14px; margin: -7px 0 0 -7px;
        border-radius: 50%; background: rgba(46,125,50,.35); border: 2px solid rgba(46,125,50,.9);
        animation: __demo-ripple .55s ease-out forwards; }
      @keyframes __demo-ripple { to { transform: scale(4.2); opacity: 0; } }\`
    document.head.appendChild(style)

    const cursor = document.createElement('div')
    cursor.id = '__demo-cursor'
    cursor.innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24"><path d="M4 2l15 9-6.5 1.6L9.6 19z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>'
    document.body.appendChild(cursor)

    let pos = { x: 40, y: 40 }
    try { pos = JSON.parse(sessionStorage.getItem('__demo-pos') || 'null') || pos } catch {}
    const move = (x, y) => {
      cursor.style.left = x + 'px'
      cursor.style.top = y + 'px'
      try { sessionStorage.setItem('__demo-pos', JSON.stringify({ x, y })) } catch {}
    }
    move(pos.x, pos.y)

    window.addEventListener('mousemove', (e) => move(e.clientX, e.clientY), true)
    window.addEventListener('mousedown', (e) => {
      const ripple = document.createElement('div')
      ripple.className = '__demo-ripple'
      ripple.style.left = e.clientX + 'px'
      ripple.style.top = e.clientY + 'px'
      document.body.appendChild(ripple)
      setTimeout(() => ripple.remove(), 700)
    }, true)
  }

  if (document.body) install()
  else document.addEventListener('DOMContentLoaded', install)
})()
`

// ---------------------------------------------------------------------------
// Driver: thao tác giống người thật + ghi lại thời điểm bấm để zoom ở bước render
// ---------------------------------------------------------------------------
export function createDriver(page, config, clock) {
  const clicks = []
  let mouse = { x: 80, y: 80 }

  const pause = (ms) => sleep(ms)

  async function moveTo(x, y, steps = 28) {
    await page.mouse.move(x, y, { steps })
    mouse = { x, y }
  }

  async function resolveBox(target) {
    const locator = typeof target === 'string' ? page.locator(target).first() : target.first()
    await locator.waitFor({ state: 'visible', timeout: 6000 })
    await locator.scrollIntoViewIfNeeded()
    await pause(250)
    const box = await locator.boundingBox()
    if (!box) throw new Error('Không lấy được vị trí phần tử')
    return { locator, box }
  }

  const driver = {
    clicks,
    pause,

    async goto(urlPath) {
      const url = urlPath.startsWith('http') ? urlPath : `${config.baseUrl}${urlPath}`
      await page.goto(url, { waitUntil: 'networkidle' })
      await pause(900)
    },

    async hover(target) {
      const { box } = await resolveBox(target)
      await moveTo(box.x + box.width / 2, box.y + box.height / 2)
      await pause(400)
    },

    async click(target, { settle = 1200 } = {}) {
      const { box } = await resolveBox(target)
      // Tránh bấm đúng mép: nhích vào giữa, lệch nhẹ cho tự nhiên
      const x = box.x + Math.min(box.width - 4, Math.max(4, box.width / 2 + (Math.random() * 6 - 3)))
      const y = box.y + box.height / 2
      await moveTo(x, y)
      await pause(220)
      clicks.push({ t: clock(), x: Math.round(x), y: Math.round(y) })
      await page.mouse.click(x, y)
      await pause(settle)
    },

    async type(target, text, { delay = 75 } = {}) {
      await driver.click(target, { settle: 250 })
      await page.keyboard.type(text, { delay })
      await pause(500)
    },

    async select(target, value) {
      const { locator } = await resolveBox(target)
      await driver.hover(target)
      await locator.selectOption(value)
      await pause(700)
    },

    // Cuộn mượt bằng nhiều bước wheel nhỏ
    async scroll(totalPx, { duration = 1800 } = {}) {
      const steps = 24
      const stepPx = totalPx / steps
      for (let i = 0; i < steps; i += 1) {
        await page.mouse.wheel(0, stepPx)
        await pause(duration / steps)
      }
      await pause(500)
    },

    async scrollTop() {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
      await pause(1200)
    },

    // Chạy một bước, nếu lỗi thì chỉ cảnh báo để không làm hỏng cả buổi quay
    async safe(label, fn) {
      try {
        await fn()
      } catch (error) {
        console.warn(`   ⚠ Bỏ qua bước "${label}": ${error.message.split('\n')[0]}`)
      }
    },
  }

  return driver
}
