import { useState, useRef, useCallback } from 'react'
import webgazer from 'webgazer'

const SMOOTH = 0.72 // EMA weight for previous position — higher = smoother but more lag

function smoothPoint(prev, next) {
  if (!prev) return next
  return {
    t: next.t,
    x: Math.round(prev.x * SMOOTH + next.x * (1 - SMOOTH)),
    y: Math.round(prev.y * SMOOTH + next.y * (1 - SMOOTH)),
  }
}

function clamp(point) {
  return {
    ...point,
    x: Math.max(0, Math.min(window.innerWidth, point.x)),
    y: Math.max(0, Math.min(window.innerHeight, point.y)),
  }
}

export function useGaze() {
  const [gazePoint, setGazePoint] = useState(null)
  const [isReady, setIsReady] = useState(false)
  const eventsRef = useRef([])
  const startTimeRef = useRef(null)
  const activeRef = useRef(false)
  const smoothedRef = useRef(null)

  const init = useCallback(async () => {
    // Suppress WebGazer's own video/overlay UI
    try {
      webgazer.params.showVideoPreview = false
      webgazer.params.showFaceOverlay = false
      webgazer.params.showFaceFeedbackBox = false
    } catch {
      // params API varies by version — non-fatal
    }

    webgazer.clearData()

    try {
      await webgazer.setRegression('ridge').begin()
    } catch (err) {
      throw new Error(`WebGazer.begin() failed: ${err?.message ?? err}`)
    }

    // The video container (320×240, fixed at top:0 left:0) blocks calibration clicks.
    // Target only the two elements WebGazer appends directly to <body> — never touch the
    // child <video>/<canvas> elements that WebGazer needs for frame processing.
    const suppressWgElements = () => {
      const container = document.getElementById('webgazerVideoContainer')
      if (container) {
        container.style.setProperty('pointer-events', 'none', 'important')
        container.style.setProperty('opacity', '0', 'important')
      }
      const dot = document.getElementById('webgazerGazeDot')
      if (dot) dot.style.setProperty('display', 'none', 'important')
    }
    suppressWgElements()
    // Gaze dot is appended lazily via a video 'timeupdate' listener — watch for it.
    const wgObserver = new MutationObserver(suppressWgElements)
    wgObserver.observe(document.body, { childList: true })
    setTimeout(() => wgObserver.disconnect(), 10000)

    // Wire listener now so the gaze dot is live during calibration too.
    activeRef.current = true
    webgazer.setGazeListener((data) => {
      if (!data || !activeRef.current) return
      const t = startTimeRef.current ? (Date.now() - startTimeRef.current) / 1000 : 0
      const raw = { t, x: data.x, y: data.y }
      const point = clamp(smoothPoint(smoothedRef.current, raw))
      smoothedRef.current = point
      setGazePoint(point)
      eventsRef.current.push(point)
    })

    setIsReady(true)
  }, [])

  const startSession = useCallback(() => {
    startTimeRef.current = Date.now()
    eventsRef.current = []
    activeRef.current = true

    // Re-wire listener to this hook instance so it updates this component's state
    smoothedRef.current = null
    webgazer.setGazeListener((data) => {
      if (!data || !activeRef.current) return
      const t = (Date.now() - startTimeRef.current) / 1000
      const raw = { t, x: data.x, y: data.y }
      const point = clamp(smoothPoint(smoothedRef.current, raw))
      smoothedRef.current = point
      setGazePoint(point)
      eventsRef.current.push(point)
    })
  }, [])

  const stopSession = useCallback(() => {
    activeRef.current = false
    return eventsRef.current
  }, [])

  const recordCalibrationPoint = useCallback((x, y) => {
    try { webgazer.recordScreenPosition(x, y, 'click') } catch { /* ignore */ }
  }, [])

  const getVideoElement = useCallback(() => {
    try { return webgazer.getVideoElement?.() ?? null } catch { return null }
  }, [])

  const destroy = useCallback(() => {
    activeRef.current = false
    try { webgazer.end() } catch { /* ignore */ }
    setIsReady(false)
  }, [])

  return { gazePoint, isReady, init, recordCalibrationPoint, startSession, stopSession, getVideoElement, destroy }
}
