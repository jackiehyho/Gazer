import { useEffect, useRef, useState } from 'react'
import { useFaceDetection } from '../../hooks/useFaceDetection'

export default function SetupPhase({ advance }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const detectionStartedRef = useRef(false)
  const [permState, setPermState] = useState('idle') // idle | requesting | granted | denied
  const [micGranted, setMicGranted] = useState(false)
  const { faceDetected, modelsLoaded, modelError, startDetection, stopDetection } = useFaceDetection()

  useEffect(() => {
    return () => {
      stopDetection()
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  // Start detection whenever both conditions are met — handles any ordering of camera vs model load
  useEffect(() => {
    if (modelsLoaded && permState === 'granted' && !detectionStartedRef.current && videoRef.current) {
      detectionStartedRef.current = true
      startDetection(videoRef.current)
    }
  }, [modelsLoaded, permState])

  const requestPermissions = async () => {
    setPermState('requesting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      streamRef.current = stream
      setMicGranted(true)

      const videoStream = new MediaStream(stream.getVideoTracks())
      videoRef.current.srcObject = videoStream
      await videoRef.current.play()

      setPermState('granted') // triggers the useEffect above
    } catch (err) {
      console.error('Permission error:', err)
      setPermState('denied')
    }
  }

  const handleContinue = () => {
    stopDetection()
    streamRef.current?.getTracks().forEach((t) => t.stop())
    advance()
  }

  const lightingOk = faceDetected
  const canContinue = permState === 'granted' && micGranted && lightingOk

  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-60px)] gap-8 px-6 py-10">
      <div className="text-center">
        <h1 className="text-2xl font-semibold mb-2">Camera &amp; Microphone Setup</h1>
        <p className="text-gray-400 text-sm max-w-sm">
          GazeIQ needs your camera for gaze tracking and your microphone to record your thoughts.
        </p>
      </div>

      {/* Camera preview */}
      <div className="relative w-64 h-48 rounded-xl overflow-hidden bg-gray-900 border border-gray-800">
        <video
          ref={videoRef}
          muted
          playsInline
          className="w-full h-full object-cover scale-x-[-1]"
        />
        {permState !== 'granted' && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-gray-600 text-sm">No camera</span>
          </div>
        )}
        {permState === 'granted' && (
          <div
            className={`absolute bottom-2 right-2 flex items-center gap-1.5 text-xs px-2 py-1 rounded-full transition-colors ${
              lightingOk ? 'bg-emerald-900/80 text-emerald-300' : 'bg-gray-800/80 text-gray-400'
            }`}
          >
            <div className={`w-1.5 h-1.5 rounded-full ${lightingOk ? 'bg-emerald-400 animate-pulse' : 'bg-gray-500'}`} />
            {lightingOk ? 'Face detected' : modelsLoaded ? 'Looking for face…' : 'Loading model…'}
          </div>
        )}
      </div>

      {/* Checklist */}
      <div className="flex flex-col gap-2 w-64">
        <CheckItem
          label="Camera access"
          state={permState === 'granted' ? 'ok' : permState === 'denied' ? 'error' : 'pending'}
        />
        <CheckItem
          label="Microphone access"
          state={micGranted ? 'ok' : permState === 'denied' ? 'error' : 'pending'}
        />
        <CheckItem
          label="Face detected (lighting ok)"
          state={lightingOk ? 'ok' : permState === 'granted' ? 'waiting' : 'pending'}
        />
      </div>

      {modelError && (
        <p className="text-red-400 text-xs text-center max-w-xs">
          Face detection failed to load: {modelError}
        </p>
      )}

      {permState === 'denied' && (
        <p className="text-red-400 text-sm text-center max-w-xs">
          Permission denied. Allow camera and microphone in your browser settings and reload.
        </p>
      )}

      {permState === 'idle' && (
        <button
          onClick={requestPermissions}
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-6 py-3 rounded-lg transition-colors"
        >
          Allow Camera &amp; Microphone
        </button>
      )}

      {permState === 'requesting' && (
        <p className="text-gray-400 text-sm">Waiting for permission…</p>
      )}

      {permState === 'granted' && (
        <button
          onClick={handleContinue}
          disabled={!canContinue}
          className={`font-medium px-6 py-3 rounded-lg transition-colors ${
            canContinue
              ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
              : 'bg-gray-800 text-gray-600 cursor-not-allowed'
          }`}
        >
          {canContinue ? 'Continue to Baseline →' : 'Position your face in view'}
        </button>
      )}
    </div>
  )
}

function CheckItem({ label, state }) {
  const icon = {
    ok: <span className="text-emerald-400">✓</span>,
    error: <span className="text-red-400">✕</span>,
    waiting: <span className="text-amber-400 animate-pulse">◌</span>,
    pending: <span className="text-gray-600">◌</span>,
  }[state]

  return (
    <div className="flex items-center gap-3 text-sm">
      <div className="w-5 text-center">{icon}</div>
      <span className={state === 'ok' ? 'text-white' : 'text-gray-500'}>{label}</span>
    </div>
  )
}
