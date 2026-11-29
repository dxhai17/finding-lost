// Bước 1: sinh giọng đọc tiếng Việt cho từng cảnh bằng edge-tts, đo thời lượng từng file
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { DEMO_DIR, AUDIO_DIR, WORK_DIR, ensureDirs, loadConfig, run, audioDuration, sleep } from './lib.mjs'
import { scenes } from '../scenes.mjs'

ensureDirs()
const config = loadConfig()

const venvBin = path.join(DEMO_DIR, '.venv', 'bin', 'edge-tts')
const edgeTts = fs.existsSync(venvBin) ? venvBin : 'edge-tts'

const cachePath = path.join(WORK_DIR, 'tts-cache.json')
const cache = fs.existsSync(cachePath) ? JSON.parse(fs.readFileSync(cachePath, 'utf8')) : {}

const result = []
let total = 0
console.log(`🎙  Giọng: ${config.voice} (tốc độ ${config.rate})`)

for (const scene of scenes) {
  const file = path.join(AUDIO_DIR, `${scene.id}.mp3`)
  const hash = crypto
    .createHash('sha1')
    .update(`${config.voice}|${config.rate}|${scene.narration}`)
    .digest('hex')

  if (!(fs.existsSync(file) && cache[scene.id] === hash)) {
    process.stdout.write(`   → ${scene.id} ... `)
    // edge-tts thỉnh thoảng bị dịch vụ đóng kết nối (giới hạn tốc độ) => thử lại với thời gian chờ tăng dần
    let lastError
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      try {
        run(edgeTts, [
          '--voice', config.voice,
          `--rate=${config.rate}`,
          '--text', scene.narration,
          '--write-media', file,
        ])
        lastError = null
        break
      } catch (error) {
        lastError = error
        process.stdout.write(`(lần ${attempt} lỗi, thử lại) `)
        await sleep(2000 * attempt)
      }
    }
    if (lastError) throw lastError
    cache[scene.id] = hash
    fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2))
    console.log('xong')
    await sleep(800)
  } else {
    console.log(`   ✓ ${scene.id} (dùng lại file cũ)`)
  }

  const duration = audioDuration(file)
  total += duration
  result.push({ id: scene.id, title: scene.title, narration: scene.narration, file, duration })
}

fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2))
fs.writeFileSync(path.join(WORK_DIR, 'tts.json'), JSON.stringify(result, null, 2))
console.log(`\n✅ Tổng thời lượng giọng đọc: ${total.toFixed(1)}s (~${(total / 60).toFixed(1)} phút)`)
console.log('   Video cuối thường dài hơn khoảng 20–40% do thời gian thao tác.')
