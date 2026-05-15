import { useEffect, useRef, useState } from 'react'
import { useFaceDetection } from '../../hooks/useFaceDetection'

const BASELINE_DURATION = 10

export default function BaselinePhase({ advance }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const [secondsLeft, setSecondsLeft] = useState(BASELINE_DURATION)
  const [started, setStarted] = useState(false)
  const { expressions, faceDetected, modelsLoaded, startDetection, stopDetection } = useFaceDetection()

  useEffect(() => {
    let cancelled = false
    const init = async () => {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true })
      if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return }
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        try { await videoRef.current.play() } catch (e) {
          if (e.name !== 'AbortError') console.error(e) // AbortError = StrictMode double-fire, ignore
        }
      }
    }
    init()
    return () => {
      cancelled = true
      stopDetection()
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const handleStart = () => {
    setStarted(true)
    startDetection(videoRef.current)

    let remaining = BASELINE_DURATION
    const tick = setInterval(() => {
      remaining -= 1
      setSecondsLeft(remaining)
      if (remaining <= 0) {
        clearInterval(tick)
        const events = stopDetection()
        // Average expressions across baseline window
        const baseline = averageExpressions(events)
        streamRef.current?.getTracks().forEach((t) => t.stop())
        advance({ baseline })
      }
    }, 1000)
  }

  const progress = ((BASELINE_DURATION - secondsLeft) / BASELINE_DURATION) * 100

  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-60px)] gap-8 px-6 py-10">
      <div className="text-center">
        <h1 className="text-2xl font-semibold mb-2">Neutral Baseline</h1>
        <p className="text-gray-400 text-sm max-w-sm">
          Look naturally at the camera for {BASELINE_DURATION} seconds. This calibrates your
          emotional baseline so we can detect changes during the session.
        </p>
      </div>

      {/* Camera preview */}
      <div className="relative w-64 h-48 rounded-xl overflow-hidden bg-gray-900 border border-gray-800">
        <video ref={videoRef} muted playsInline className="w-full h-full object-cover scale-x-[-1]" />
        {faceDetected && (
          <div className="absolute bottom-2 right-2 text-xs bg-emerald-900/80 text-emerald-300 px-2 py-1 rounded-full">
            ✓ Face locked
          </div>
        )}
      </div>

      {/* Progress ring / countdown */}
      {started && (
        <div className="flex flex-col items-center gap-3">
          <div className="relative w-20 h-20">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 80 80">
              <circle cx="40" cy="40" r="34" fill="none" stroke="#1f2937" strokeWidth="6" />
              <circle
                cx="40" cy="40" r="34"
                fill="none"
                stroke="#6366f1"
                strokeWidth="6"
                strokeDasharray={`${2 * Math.PI * 34}`}
                strokeDashoffset={`${2 * Math.PI * 34 * (1 - progress / 100)}`}
                strokeLinecap="round"
                className="transition-all duration-1000"
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-2xl font-bold tabular-nums">
              {secondsLeft}
            </span>
          </div>
          <p className="text-gray-400 text-sm">Stay still and look naturally…</p>
        </div>
      )}

      {!started && (
        <button
          onClick={handleStart}
          disabled={!modelsLoaded}
          className={`font-medium px-6 py-3 rounded-lg transition-colors ${
            modelsLoaded
              ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
              : 'bg-gray-800 text-gray-600 cursor-not-allowed'
          }`}
        >
          {modelsLoaded ? 'Start Baseline Capture' : 'Loading face detection…'}
        </button>
      )}
    </div>
  )
}

function averageExpressions(events) {
  if (!events.length) return null
  const keys = ['happy', 'sad', 'angry', 'fearful', 'disgusted', 'surprised', 'neutral']
  const sums = Object.fromEntries(keys.map((k) => [k, 0]))
  events.forEach(({ expressions }) => {
    keys.forEach((k) => { sums[k] += expressions[k] ?? 0 })
  })
  return Object.fromEntries(keys.map((k) => [k, sums[k] / events.length]))
}
