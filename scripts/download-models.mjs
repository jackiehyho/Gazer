import { createWriteStream, mkdirSync } from 'fs'
import { pipeline } from 'stream/promises'

const BASE = 'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights'
const FILES = [
  'tiny_face_detector_model-weights_manifest.json',
  'tiny_face_detector_model-shard1',
  'face_expression_model-weights_manifest.json',
  'face_expression_model-shard1',
]

mkdirSync('public/models', { recursive: true })

for (const file of FILES) {
  const res = await fetch(`${BASE}/${file}`)
  if (!res.ok) throw new Error(`Failed to fetch ${file}: ${res.status}`)
  await pipeline(res.body, createWriteStream(`public/models/${file}`))
  console.log(`✓ ${file}`)
}
console.log('Models ready in public/models/')
