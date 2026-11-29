// Bước 2: quay web production bằng Playwright, chạy từng cảnh khớp với độ dài giọng đọc.
// Kết quả: work/raw.webm + work/timeline.json (thời điểm bắt đầu mỗi cảnh và mọi cú bấm chuột)
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import {
  WORK_DIR, VIEWPORT, CURSOR_INIT_SCRIPT, ensureDirs, loadConfig, createDriver, sleep,
} from './lib.mjs'
import { scenes } from '../scenes.mjs'

ensureDirs()
const config = loadConfig()

const ttsPath = path.join(WORK_DIR, 'tts.json')
if (!fs.existsSync(ttsPath)) {
  console.error('Chưa có giọng đọc. Chạy trước: npm run tts')
  process.exit(1)
}
const tts = Object.fromEntries(JSON.parse(fs.readFileSync(ttsPath, 'utf8')).map((item) => [item.id, item]))

for (const [label, account] of [['user', config.user], ['admin', config.admin]]) {
  if (!account.email || !account.password) {
    console.error(`Thiếu tài khoản ${label} trong demo/.env (xem demo/.env.example)`)
    process.exit(1)
  }
}

// Xóa video thô cũ
const rawDir = path.join(WORK_DIR, 'raw')
fs.rmSync(rawDir, { recursive: true, force: true })
fs.mkdirSync(rawDir, { recursive: true })

const AUDIO_LEAD = 0.4 // giọng đọc bắt đầu sau khi cảnh bắt đầu một chút
const SCENE_TAIL = 0.5 // nghỉ sau khi đọc xong trước khi sang cảnh kế

console.log(`🎬 Quay ${config.baseUrl} (${config.headless ? 'ẩn' : 'hiện'} trình duyệt)`)

const browser = await chromium.launch({ headless: config.headless })
const context = await browser.newContext({
  viewport: VIEWPORT,
  deviceScaleFactor: 1,
  locale: 'vi-VN',
  timezoneId: 'Asia/Ho_Chi_Minh',
  recordVideo: { dir: rawDir, size: VIEWPORT },
})
await context.addInitScript(CURSOR_INIT_SCRIPT)

const page = await context.newPage()
const t0 = Date.now()
const clock = () => (Date.now() - t0) / 1000 + config.videoOffset
const driver = createDriver(page, config, clock)

const timeline = []

try {
  for (const scene of scenes) {
    const audio = tts[scene.id]
    if (!audio) throw new Error(`Thiếu audio cho cảnh ${scene.id}, hãy chạy lại npm run tts`)

    const start = clock()
    const audioStart = start + AUDIO_LEAD
    const audioEnd = audioStart + audio.duration
    console.log(`▶ ${scene.id}  (giọng đọc ${audio.duration.toFixed(1)}s)`)

    await sleep(AUDIO_LEAD * 1000)
    await scene.run({ page, d: driver, config })

    const actionsEnd = clock()
    const remaining = audioEnd + SCENE_TAIL - actionsEnd
    if (remaining > 0) await sleep(remaining * 1000)
    else console.log(`   ⓘ thao tác dài hơn giọng đọc ${(-remaining).toFixed(1)}s (có đoạn im lặng)`)

    timeline.push({
      id: scene.id,
      title: scene.title,
      narration: scene.narration,
      start,
      audioStart,
      audioEnd,
      end: clock(),
      audioFile: audio.file,
    })
  }
} finally {
  const totalSeconds = clock()
  await page.close()
  await context.close() // flush file video
  await browser.close()

  const files = fs.readdirSync(rawDir).filter((f) => f.endsWith('.webm'))
  if (files.length > 0) {
    fs.renameSync(path.join(rawDir, files[0]), path.join(WORK_DIR, 'raw.webm'))
  }
  fs.writeFileSync(
    path.join(WORK_DIR, 'timeline.json'),
    JSON.stringify({ duration: totalSeconds, scenes: timeline, clicks: driver.clicks }, null, 2)
  )
  console.log(`\n✅ Đã quay ${totalSeconds.toFixed(1)}s, ${driver.clicks.length} lần bấm chuột → demo/work/raw.webm`)
}
