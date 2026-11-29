// Bước 3: hậu kỳ bằng ffmpeg
//   - Zoom mượt vào điểm bấm chuột (mỗi lần zoom là một đoạn ngắn, rồi nối lại)
//   - Trộn giọng đọc của từng cảnh vào đúng thời điểm
//   - Xuất phụ đề .srt (và nhúng vào mp4, hoặc ghi cứng nếu DEMO_BURN_SUBS=1)
// Kết quả: output/demo.mp4, output/demo.srt
import fs from 'node:fs'
import path from 'node:path'
import { WORK_DIR, OUTPUT_DIR, VIEWPORT, ensureDirs, loadConfig, run, audioDuration, formatSrtTime } from './lib.mjs'

ensureDirs()
const config = loadConfig()

const rawPath = path.join(WORK_DIR, 'raw.webm')
const timelinePath = path.join(WORK_DIR, 'timeline.json')
if (!fs.existsSync(rawPath) || !fs.existsSync(timelinePath)) {
  console.error('Chưa có video thô. Chạy trước: npm run record')
  process.exit(1)
}

const timeline = JSON.parse(fs.readFileSync(timelinePath, 'utf8'))
const FPS = 30
const W = VIEWPORT.width
const H = VIEWPORT.height
const videoDuration = audioDuration(rawPath)
console.log(`🎞  Video thô dài ${videoDuration.toFixed(1)}s, ${timeline.clicks.length} lần bấm chuột`)

const ffmpeg = (args) => run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...args])

// ---------------------------------------------------------------------------
// 1. Kế hoạch zoom: bỏ các cú bấm quá gần nhau để các đoạn zoom không chồng lên nhau
// ---------------------------------------------------------------------------
const LEAD = 0.7 // bắt đầu phóng to trước lúc bấm
const HOLD = 0.9 // giữ độ phóng to sau lúc bấm
const OUT = 0.6 // thu về bình thường
const WINDOW = LEAD + HOLD + OUT

const zoomWindows = []
if (config.zoom > 1) {
  let lastEnd = 0
  for (const click of timeline.clicks) {
    const start = click.t - LEAD
    const end = click.t + HOLD + OUT
    if (start < lastEnd + 0.05 || start < 0 || end > videoDuration - 0.1) continue
    zoomWindows.push({ start, end, tc: click.t, x: click.x, y: click.y })
    lastEnd = end
  }
}
console.log(`🔍 Zoom ${zoomWindows.length}/${timeline.clicks.length} lần bấm (x${config.zoom})`)

// Biểu thức smoothstep theo thời gian cục bộ của đoạn (giây)
const T = `(on/${FPS})`
const clip = (from, dur) => `min(1,max(0,(${T}-${from.toFixed(3)})/${dur}))`
const smooth = (from, dur) => {
  const c = clip(from, dur)
  return `(${c})*(${c})*(3-2*(${c}))`
}

function zoomFilter(win) {
  const localClick = win.tc - win.start
  const ease = `((${smooth(0, LEAD * 0.8)})-(${smooth(localClick + HOLD, OUT)}))`
  const z = `1+${(config.zoom - 1).toFixed(3)}*${ease}`
  const cx = `(${W / 2}+${ease}*${win.x - W / 2})`
  const cy = `(${H / 2}+${ease}*${win.y - H / 2})`
  const x = `min(max(${cx}/${W}*iw-iw/zoom/2,0),iw-iw/zoom)`
  const y = `min(max(${cy}/${H}*ih-ih/zoom/2,0),ih-ih/zoom)`
  // Phóng ảnh gốc lên 3x trước khi zoompan để chuyển động không bị giật do làm tròn pixel
  return (
    `fps=${FPS},scale=${W * 3}:${H * 3}:flags=bicubic,` +
    `zoompan=z='${z}':x='${x}':y='${y}':d=1:s=${W}x${H}:fps=${FPS},format=yuv420p`
  )
}

const ENCODE = ['-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-an']
const segDir = path.join(WORK_DIR, 'segments')
fs.rmSync(segDir, { recursive: true, force: true })
fs.mkdirSync(segDir, { recursive: true })

const segments = []
let cursor = 0
const addSegment = (from, to, filter) => {
  if (to - from < 0.04) return
  const file = path.join(segDir, `seg-${String(segments.length).padStart(3, '0')}.mp4`)
  ffmpeg(['-ss', from.toFixed(3), '-t', (to - from).toFixed(3), '-i', rawPath, '-vf', filter, ...ENCODE, file])
  segments.push(file)
}

const plainFilter = `fps=${FPS},scale=${W}:${H},format=yuv420p`
zoomWindows.forEach((win, index) => {
  process.stdout.write(`   zoom ${index + 1}/${zoomWindows.length}\r`)
  addSegment(cursor, win.start, plainFilter)
  addSegment(win.start, win.end, zoomFilter(win))
  cursor = win.end
})
addSegment(cursor, videoDuration, plainFilter)
console.log('\n   đã cắt xong các đoạn video')

const concatList = path.join(segDir, 'list.txt')
fs.writeFileSync(concatList, segments.map((f) => `file '${f}'`).join('\n'))
const videoOnly = path.join(WORK_DIR, 'video-zoomed.mp4')
ffmpeg(['-f', 'concat', '-safe', '0', '-i', concatList, '-c', 'copy', videoOnly])

// ---------------------------------------------------------------------------
// 2. Âm thanh: đặt từng file giọng đọc vào đúng thời điểm rồi trộn
// ---------------------------------------------------------------------------
const audioScenes = timeline.scenes.filter((s) => fs.existsSync(s.audioFile))
const audioInputs = audioScenes.flatMap((s) => ['-i', s.audioFile])
const delays = audioScenes
  .map((s, i) => {
    const ms = Math.round((s.audioStart + 0) * 1000)
    return `[${i}:a]adelay=${ms}|${ms}[a${i}]`
  })
  .join(';')
const mixInputs = audioScenes.map((_, i) => `[a${i}]`).join('')
const audioFilter =
  `${delays};${mixInputs}amix=inputs=${audioScenes.length}:normalize=0:duration=longest,` +
  `loudnorm=I=-16:TP=-1.5:LRA=11,apad[aout]`
const audioOnly = path.join(WORK_DIR, 'voice.m4a')
ffmpeg([
  ...audioInputs,
  '-filter_complex', audioFilter,
  '-map', '[aout]', '-t', videoDuration.toFixed(3),
  '-c:a', 'aac', '-b:a', '192k', audioOnly,
])

// ---------------------------------------------------------------------------
// 3. Phụ đề: chia lời thuyết minh theo câu, phân bổ thời gian theo độ dài chữ
// ---------------------------------------------------------------------------
const srtPath = path.join(OUTPUT_DIR, 'demo.srt')
const cues = []
for (const scene of timeline.scenes) {
  const sentences = scene.narration.split(/(?<=[.!?])\s+/).filter(Boolean)
  const totalChars = sentences.reduce((sum, s) => sum + s.length, 0)
  const span = scene.audioEnd - scene.audioStart
  let t = scene.audioStart
  for (const sentence of sentences) {
    const dur = (sentence.length / totalChars) * span
    cues.push({ start: t, end: t + dur, text: sentence })
    t += dur
  }
}
fs.writeFileSync(
  srtPath,
  cues.map((c, i) => `${i + 1}\n${formatSrtTime(c.start)} --> ${formatSrtTime(c.end)}\n${c.text}\n`).join('\n')
)

// ---------------------------------------------------------------------------
// 4. Xuất file cuối
// ---------------------------------------------------------------------------
const finalPath = path.join(OUTPUT_DIR, 'demo.mp4')
if (config.burnSubs) {
  const style = "FontName=DejaVu Sans,FontSize=18,Outline=2,Shadow=0,MarginV=28,PrimaryColour=&H00FFFFFF&"
  ffmpeg([
    '-i', videoOnly, '-i', audioOnly,
    '-vf', `subtitles='${srtPath.replace(/'/g, "\\'")}':force_style='${style}'`,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-c:a', 'copy', '-shortest', '-movflags', '+faststart', finalPath,
  ])
} else {
  ffmpeg([
    '-i', videoOnly, '-i', audioOnly, '-i', srtPath,
    '-map', '0:v', '-map', '1:a', '-map', '2:s',
    '-c:v', 'copy', '-c:a', 'copy', '-c:s', 'mov_text',
    '-metadata:s:s:0', 'language=vie',
    '-shortest', '-movflags', '+faststart', finalPath,
  ])
}

console.log(`\n✅ Xong: ${finalPath} (${audioDuration(finalPath).toFixed(1)}s)`)
console.log(`   Phụ đề: ${srtPath}`)
