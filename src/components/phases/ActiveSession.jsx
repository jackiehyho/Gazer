import { useEffect, useRef, useState } from 'react'
import { useGaze } from '../../hooks/useGaze'
import { useFaceDetection } from '../../hooks/useFaceDetection'
import { useAudioRecording } from '../../hooks/useAudioRecording'
import MockWebsite from '../MockWebsite'

const SESSION_DURATION = 120 // seconds
const PROMPTS = [
  { at: 20, text: 'What are you looking for right now?' },
  { at: 60, text: 'Is anything confusing or unclear?' },
  { at: 90, text: 'What would you expect to happen if you clicked that?' },
]

export default function ActiveSession({ advance }) {
  const [elapsed, setElapsed] = useState(0)
  const [activePrompt, setActivePrompt] = useState(null)
  const [promptResponse, setPromptResponse] = useState('')
  const promptsShownRef = useRef(new Set())
  const testSurfaceRef = useRef(null)

  const { gazePoint, startSession: startGaze, stopSession: stopGaze, getVideoElement, destroy: destroyGaze } = useGaze()
  const { expressions, startDetection, stopDetection } = useFaceDetection()
  const { start: startAudio, stop: stopAudio } = useAudioRecording()

  // Start all streams on mount
  useEffect(() => {
    const boot = async () => {
      startGaze()
      await startAudio()

      // Reuse WebGazer's video element for face detection (avoids a second camera stream)
      setTimeout(() => {
        const wgVideo = getVideoElement()
        if (wgVideo) startDetection(wgVideo)
      }, 500)
    }
    boot()

    return () => {
      stopGaze()
      stopDetection()
    }
  }, [])

  // Session clock + prompt triggers
  useEffect(() => {
    const interval = setInterval(() => {
      setElapsed((prev) => {
        const next = prev + 1

        // Prompt triggers
        PROMPTS.forEach((p) => {
          if (next >= p.at && !promptsShownRef.current.has(p.at)) {
            promptsShownRef.current.add(p.at)
            setActivePrompt(p)
          }
        })

        // Auto-end
        if (next >= SESSION_DURATION) {
          clearInterval(interval)
          handleEnd()
        }

        return next
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  const handleEnd = async () => {
    const gazeEvents = stopGaze()
    const expressionEvents = stopDetection()
    const audioBlob = await stopAudio()
    destroyGaze() // closes WebGazer's camera stream
    advance({
      gazeEvents,
      expressionEvents,
      audioBlob,
      duration: elapsed,
      startTime: Date.now() - elapsed * 1000,
    })
  }

  const dismissPrompt = () => {
    setPromptResponse('')
    setActivePrompt(null)
  }

  const timeLeft = SESSION_DURATION - elapsed
  const mm = String(Math.floor(timeLeft / 60)).padStart(2, '0')
  const ss = String(timeLeft % 60).padStart(2, '0')

  // Derive current UX emotion from expressions relative to baseline
  const emotion = inferEmotion(expressions)

  return (
    <div className="relative w-full min-h-[calc(100vh-60px)] overflow-hidden bg-white">
      {/* Test surface */}
      <div ref={testSurfaceRef} className="w-full h-full">
        <MockWebsite />
      </div>

      {/* Gaze dot */}
      {gazePoint && (
        <div
          className="pointer-events-none fixed w-[150px] h-[150px] rounded-full bg-red-500/60 ring-2 ring-red-300/40 -translate-x-1/2 -translate-y-1/2 transition-all duration-75 z-40"
          style={{ left: gazePoint.x, top: gazePoint.y }}
        />
      )}

      {/* HUD — top right */}
      <div className="fixed top-4 right-4 z-50 flex flex-col items-end gap-2">
        <div className="bg-gray-950/90 backdrop-blur rounded-xl px-4 py-2.5 flex items-center gap-3 border border-gray-800">
          {/* Recording dot */}
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <span className="text-white text-sm font-mono tabular-nums">{mm}:{ss}</span>
          </div>
          <div className="w-px h-4 bg-gray-700" />
          <span className="text-xs text-gray-400">
            {emotion ? EMOTION_LABELS[emotion] : '—'}
          </span>
        </div>

        <button
          onClick={handleEnd}
          className="bg-gray-900/90 backdrop-blur border border-gray-700 hover:border-gray-500 text-gray-300 hover:text-white text-sm px-4 py-2 rounded-lg transition-colors"
        >
          I'm done
        </button>
      </div>

      {/* Gaze event counter — bottom left debug */}
      <div className="fixed bottom-4 left-4 z-50 text-xs text-gray-600 bg-gray-950/70 rounded px-2 py-1">
        {gazePoint ? `gaze (${gazePoint.x}, ${gazePoint.y})` : 'no gaze'}
      </div>

      {/* Prompt overlay */}
      {activePrompt && (
        <div className="fixed inset-0 z-50 flex items-end justify-center pb-16 pointer-events-none">
          <div className="bg-gray-950/95 backdrop-blur border border-gray-700 rounded-2xl p-6 w-full max-w-md pointer-events-auto mx-4">
            <p className="text-white font-medium mb-3">{activePrompt.text}</p>
            <p className="text-gray-400 text-sm mb-4">
              Think aloud — just keep speaking naturally.
            </p>
            <button
              onClick={dismissPrompt}
              className="bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
            >
              Got it, continuing…
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

const EMOTION_LABELS = {
  confused: '😕 Confused',
  frustrated: '😤 Frustrated',
  surprised: '😲 Surprised',
  flowing: '✓ Flowing',
  delighted: '😊 Delighted',
  neutral: '· Neutral',
}

function inferEmotion(expressions) {
  if (!expressions) return null
  if (expressions.fearful > 0.3) return 'confused'
  if (expressions.angry > 0.2) return 'frustrated'
  if (expressions.surprised > 0.4) return 'surprised'
  if (expressions.happy > 0.4) return 'delighted'
  if (expressions.neutral > 0.8) return 'flowing'
  return 'neutral'
}
