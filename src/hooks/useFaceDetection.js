import { useState, useRef, useCallback, useEffect } from 'react'

// MediaPipe FaceMesh loaded from CDN as window.FaceMesh (see index.html)
// Uses WASM — no TF.js dependency, no conflict with WebGazer's TF.js 3.x

let meshInstance = null
let meshReady = false
let meshPromise = null

async function initMesh() {
  if (meshReady) return meshInstance
  if (meshPromise) return meshPromise

  meshPromise = new Promise((resolve, reject) => {
    const FaceMesh = window.FaceMesh
    if (!FaceMesh) {
      reject(new Error('MediaPipe FaceMesh CDN script not loaded'))
      return
    }
    const mesh = new FaceMesh({
      locateFile: (file) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4/${file}`,
    })
    mesh.setOptions({
      maxNumFaces: 1,
      refineLandmarks: false,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    })
    mesh.onResults(() => {}) // placeholder — real handler set per-detection
    mesh.initialize()
      .then(() => {
        meshInstance = mesh
        meshReady = true
        resolve(mesh)
      })
      .catch(reject)
  })

  return meshPromise
}

export function useFaceDetection() {
  const [expressions, setExpressions] = useState(null)
  const [faceDetected, setFaceDetected] = useState(false)
  const [modelsLoaded, setModelsLoaded] = useState(meshReady)
  const [modelError, setModelError] = useState(null)
  const intervalRef = useRef(null)
  const eventsRef = useRef([])
  const startTimeRef = useRef(null)
  const activeRef = useRef(false)
  const latestLandmarksRef = useRef(null)

  useEffect(() => {
    if (!meshReady) {
      initMesh()
        .then(() => setModelsLoaded(true))
        .catch((err) => {
          console.error('[MediaPipe] init failed:', err)
          setModelError(err?.message ?? String(err))
        })
    }
  }, [])

  const startDetection = useCallback((videoElement) => {
    if (!meshReady || !videoElement) {
      console.warn('[MediaPipe] startDetection called but not ready', { meshReady, hasVideo: !!videoElement })
      return
    }

    // Wire up result handler
    meshInstance.onResults((results) => {
      if (!activeRef.current) return
      const landmarks = results.multiFaceLandmarks?.[0]
      latestLandmarksRef.current = landmarks ?? null
    })

    startTimeRef.current = Date.now()
    eventsRef.current = []
    activeRef.current = true

    intervalRef.current = setInterval(async () => {
      if (!activeRef.current) return
      if (videoElement.readyState < 2) return

      try {
        await meshInstance.send({ image: videoElement })

        const landmarks = latestLandmarksRef.current
        if (landmarks) {
          setFaceDetected(true)
          const exprs = landmarksToExpressions(landmarks)
          setExpressions(exprs)
          const t = (Date.now() - startTimeRef.current) / 1000
          eventsRef.current.push({ t, expressions: exprs })
        } else {
          setFaceDetected(false)
          setExpressions(null)
        }
      } catch (err) {
        console.warn('[MediaPipe] detection error:', err?.message ?? err)
      }
    }, 200) // 5 Hz
  }, [modelsLoaded])

  const stopDetection = useCallback(() => {
    activeRef.current = false
    clearInterval(intervalRef.current)
    return eventsRef.current
  }, [])

  useEffect(() => () => clearInterval(intervalRef.current), [])

  return { expressions, faceDetected, modelsLoaded, modelError, startDetection, stopDetection }
}

// ─── Expression inference from 468 MediaPipe landmarks ────────────────────────
// Landmarks are normalized [0,1] with y increasing downward

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v))
}

function landmarksToExpressions(lm) {
  const faceH = dist(lm[10], lm[152]) // forehead → chin

  // Mouth
  const mouthGape = dist(lm[13], lm[14]) / faceH
  // Smile: mouth corners (61, 291) above center line of mouth (13)
  const cornerAvgY = (lm[61].y + lm[291].y) / 2
  const smileCurve = (lm[13].y - cornerAvgY) / faceH // positive = corners below center = frown; negative = smile

  // Eyes
  const leftEyeH = dist(lm[159], lm[145]) / faceH
  const rightEyeH = dist(lm[386], lm[374]) / faceH
  const eyeOpenness = (leftEyeH + rightEyeH) / 2

  // Eyebrows: gap between inner brow and eye centre (larger = raised)
  const leftBrowGap = (lm[159].y - lm[70].y) / faceH
  const rightBrowGap = (lm[386].y - lm[300].y) / faceH
  const browRaise = (leftBrowGap + rightBrowGap) / 2

  // Scores
  const happy = clamp(-smileCurve * 20, 0, 1)                       // corners up → positive
  const surprised = clamp((eyeOpenness - 0.06) * 12 + (browRaise - 0.12) * 8, 0, 1)
  const fearful = clamp((browRaise - 0.14) * 6 + mouthGape * 4 - 0.2, 0, 1)
  const angry = clamp((0.14 - browRaise) * 8 + 0.15 - smileCurve * 5, 0, 1)
  const neutral = clamp(1 - happy - surprised - fearful - angry, 0, 1)

  return {
    happy: +happy.toFixed(3),
    sad: 0,
    angry: +angry.toFixed(3),
    fearful: +fearful.toFixed(3),
    disgusted: 0,
    surprised: +surprised.toFixed(3),
    neutral: +neutral.toFixed(3),
  }
}
