// Kiểm tra và cài các công cụ cần thiết cho pipeline demo
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { DEMO_DIR } from './lib.mjs'

const sh = (cmd, args, opts = {}) => spawnSync(cmd, args, { stdio: 'inherit', cwd: DEMO_DIR, ...opts })
const has = (cmd) => spawnSync(cmd, ['-version'], { stdio: 'ignore' }).status === 0 || spawnSync('which', [cmd], { stdio: 'ignore' }).status === 0

console.log('1/4 Kiểm tra ffmpeg / ffprobe')
if (!has('ffmpeg') || !has('ffprobe')) {
  console.error('   ✗ Chưa có ffmpeg. Cài bằng: sudo apt install ffmpeg')
  process.exit(1)
}
console.log('   ✓ OK')

console.log('2/4 Cài Playwright Chromium')
sh('npx', ['playwright', 'install', 'chromium'])

console.log('3/4 Tạo môi trường Python (.venv) và cài edge-tts')
const venv = path.join(DEMO_DIR, '.venv')
if (!fs.existsSync(venv)) sh('python3', ['-m', 'venv', '.venv'])
sh(path.join(venv, 'bin', 'pip'), ['install', '-q', '--upgrade', 'edge-tts'])

console.log('4/4 Kiểm tra demo/.env')
if (!fs.existsSync(path.join(DEMO_DIR, '.env'))) {
  fs.copyFileSync(path.join(DEMO_DIR, '.env.example'), path.join(DEMO_DIR, '.env'))
  console.log('   → Đã tạo demo/.env từ .env.example, hãy điền tài khoản demo rồi chạy lại.')
} else {
  console.log('   ✓ Đã có demo/.env')
}
console.log('\nXong. Chạy toàn bộ: npm run all')
