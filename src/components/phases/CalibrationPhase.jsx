import { useEffect, useRef, useState } from 'react'
import { useGaze } from '../../hooks/useGaze'

// 9-point grid as viewport percentages
const CALIBRATION_POINTS = [
  { x: 10, y: 15 }, { x: 50, y: 15 }, { x: 90, y: 15 },
  { x: 10, y: 50 }, { x: 50, y: 50 }, { x: 90, y: 50 },
  { x: 10, y: 85 }, { x: 50, y: 85 }, { x: 90, y: 85 },
]
const CLICKS_NEEDED = 5

export default function CalibrationPhase({ advance }) {
  const [currentPoint, setCurrentPoint] = useState(0)
  const [clickCount, setClickCount] = useState(0)
  const [webgazerReady, setWebgazerReady] = useState(false)
  const webgazerReadyRef = useRef(false)
  const [error, setError] = useState(null)
  const { init, recordCalibrationPoint, gazePoint } = useGaze()

  useEffect(() => {
    init()
      .then(() => {
        webgazerReadyRef.current = true
        setWebgazerReady(true)
      })
      .catch((err) => {
        const msg = err?.message ?? String(err)
        console.error('[WebGazer init]', msg, err)
        setError(msg)
      })
  }, [])

  const handlePointClick = (e) => {
    if (!webgazerReadyRef.current) return

    recordCalibrationPoint(e.clientX, e.clientY)

    // Use functional updates to avoid stale closure on rapid clicks
    setClickCount((prev) => {
      const next = prev + 1
      if (next >= CLICKS_NEEDED) {
        setCurrentPoint((prevPoint) => {
          const nextPoint = prevPoint + 1
          if (nextPoint >= CALIBRATION_POINTS.length) {
            setTimeout(advance, 0) // defer so state settles first
          }
          return nextPoint < CALIBRATION_POINTS.length ? nextPoint : prevPoint
        })
        return 0
      }
      return next
    })
  }

  const point = CALIBRATION_POINTS[currentPoint]
  const totalClicks = currentPoint * CLICKS_NEEDED + clickCount
  const totalNeeded = CALIBRATION_POINTS.length * CLICKS_NEEDED
  const overallProgress = (totalClicks / totalNeeded) * 100

  return (
    <div
      className="relative w-full min-h-[calc(100vh-60px)] bg-gray-950 cursor-crosshair select-none"
      onClick={handlePointClick}
    >
      {/* Instructions */}
      <div className="absolute top-8 left-1/2 -translate-x-1/2 text-center z-10 pointer-events-none">
        <p className="text-white font-medium">Click each dot {CLICKS_NEEDED} times</p>
        <p className="text-gray-500 text-sm mt-1">
          Point {currentPoint + 1} of {CALIBRATION_POINTS.length} — {CLICKS_NEEDED - clickCount} clicks remaining
        </p>
      </div>

      {/* Overall progress bar */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 w-48 z-10 pointer-events-none">
        <div className="h-1 bg-gray-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-indigo-500 rounded-full transition-all duration-300"
            style={{ width: `${overallProgress}%` }}
          />
        </div>
        <p className="text-gray-600 text-xs text-center mt-2">
          {webgazerReady ? `${Math.round(overallProgress)}% calibrated` : 'Initializing WebGazer…'}
        </p>
      </div>

      {/* Live gaze dot */}
      {gazePoint && (
        <div
          className="pointer-events-none fixed w-[150px] h-[150px] rounded-full bg-red-500/60 ring-2 ring-red-300/40 -translate-x-1/2 -translate-y-1/2 transition-all duration-75 z-20"
          style={{ left: gazePoint.x, top: gazePoint.y }}
        />
      )}

      {/* Calibration dots */}
      {CALIBRATION_POINTS.map((p, i) => {
        const isDone = i < currentPoint
        const isCurrent = i === currentPoint
        return (
          <div
            key={i}
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
          >
            {isDone && (
              <div className="w-4 h-4 rounded-full bg-indigo-900/50 border border-indigo-800/50" />
            )}
            {isCurrent && (
              <div className="relative">
                {/* Pulse ring */}
                <div className="absolute inset-0 w-8 h-8 rounded-full bg-indigo-500/20 animate-ping -translate-x-1 -translate-y-1" />
                {/* Fill progress arc */}
                <svg className="w-8 h-8 -rotate-90" viewBox="0 0 32 32">
                  <circle cx="16" cy="16" r="12" fill="none" stroke="#312e81" strokeWidth="3" />
                  <circle
                    cx="16" cy="16" r="12"
                    fill="none"
                    stroke="#6366f1"
                    strokeWidth="3"
                    strokeDasharray={`${2 * Math.PI * 12}`}
                    strokeDashoffset={`${2 * Math.PI * 12 * (1 - clickCount / CLICKS_NEEDED)}`}
                    className="transition-all duration-150"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-2 h-2 rounded-full bg-indigo-400" />
                </div>
              </div>
            )}
            {!isDone && !isCurrent && (
              <div className="w-3 h-3 rounded-full bg-gray-800 border border-gray-700" />
            )}
          </div>
        )
      })}

      {error && (
        <div className="absolute inset-0 flex items-center justify-center p-6">
          <div className="bg-red-950 border border-red-800 rounded-xl p-6 max-w-lg w-full text-center">
            <p className="text-red-300 font-medium mb-2">WebGazer failed to initialize</p>
            <p className="text-red-400/70 text-sm font-mono break-all">{error}</p>
            <button
              onClick={() => { setError(null); init().then(() => { webgazerReadyRef.current = true; setWebgazerReady(true) }).catch((e) => setError(e?.message ?? String(e))) }}
              className="mt-4 bg-red-900 hover:bg-red-800 text-red-200 text-sm px-4 py-2 rounded-lg transition-colors"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {!webgazerReady && !error && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-gray-400 text-sm">Loading WebGazer…</p>
          </div>
        </div>
      )}
    </div>
  )
}
