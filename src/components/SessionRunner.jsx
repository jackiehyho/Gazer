import { useState, useRef } from 'react'
import SetupPhase from './phases/SetupPhase'
import BaselinePhase from './phases/BaselinePhase'
import CalibrationPhase from './phases/CalibrationPhase'
import ActiveSession from './phases/ActiveSession'
import CompletePhase from './phases/CompletePhase'

const PHASES = ['setup', 'baseline', 'calibration', 'active', 'complete']

const PHASE_LABELS = {
  setup: 'Camera Setup',
  baseline: 'Baseline',
  calibration: 'Calibration',
  active: 'Session',
  complete: 'Done',
}

export default function SessionRunner() {
  const [phase, setPhase] = useState('setup')
  const sessionDataRef = useRef({
    startTime: null,
    gazeEvents: [],
    expressionEvents: [],
    baseline: null,
    audioBlob: null,
    duration: 0,
  })

  const advance = (updates = {}) => {
    Object.assign(sessionDataRef.current, updates)
    const idx = PHASES.indexOf(phase)
    if (idx < PHASES.length - 1) setPhase(PHASES[idx + 1])
  }

  const phaseIndex = PHASES.indexOf(phase)

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      {/* Progress bar */}
      {phase !== 'complete' && (
        <div className="flex items-center gap-1 px-6 pt-5 pb-4">
          {PHASES.filter((p) => p !== 'complete').map((p, i) => (
            <div key={p} className="flex items-center gap-1">
              <div className="flex items-center gap-2">
                <div
                  className={`w-2 h-2 rounded-full transition-colors ${
                    i < phaseIndex
                      ? 'bg-indigo-400'
                      : i === phaseIndex
                      ? 'bg-white'
                      : 'bg-gray-700'
                  }`}
                />
                <span
                  className={`text-xs ${
                    i === phaseIndex ? 'text-white' : 'text-gray-600'
                  }`}
                >
                  {PHASE_LABELS[p]}
                </span>
              </div>
              {i < PHASES.filter((p) => p !== 'complete').length - 1 && (
                <div className={`w-8 h-px mx-1 ${i < phaseIndex ? 'bg-indigo-700' : 'bg-gray-800'}`} />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Phase content */}
      <div className="flex-1">
        {phase === 'setup' && <SetupPhase advance={advance} />}
        {phase === 'baseline' && <BaselinePhase advance={advance} />}
        {phase === 'calibration' && <CalibrationPhase advance={advance} />}
        {phase === 'active' && <ActiveSession advance={advance} />}
        {phase === 'complete' && <CompletePhase sessionData={sessionDataRef.current} />}
      </div>
    </div>
  )
}
