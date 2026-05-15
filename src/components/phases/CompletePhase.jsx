export default function CompletePhase({ sessionData }) {
  const { gazeEvents = [], expressionEvents = [], audioBlob, duration = 0, baseline } = sessionData

  const mm = String(Math.floor(duration / 60)).padStart(2, '0')
  const ss = String(duration % 60).padStart(2, '0')

  const audioUrl = audioBlob ? URL.createObjectURL(audioBlob) : null

  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-8 px-6 py-10 bg-gray-950">
      <div className="text-center">
        <div className="text-5xl mb-4">✓</div>
        <h1 className="text-2xl font-semibold mb-2">Session Complete</h1>
        <p className="text-gray-400 text-sm">Your session has been recorded.</p>
      </div>

      {/* Session stats */}
      <div className="grid grid-cols-2 gap-3 w-full max-w-xs">
        <StatCard label="Duration" value={`${mm}:${ss}`} />
        <StatCard label="Gaze events" value={gazeEvents.length.toLocaleString()} />
        <StatCard label="Expression samples" value={expressionEvents.length.toLocaleString()} />
        <StatCard label="Audio" value={audioBlob ? `${(audioBlob.size / 1024).toFixed(0)} KB` : '—'} />
      </div>

      {/* Baseline preview */}
      {baseline && (
        <div className="w-full max-w-xs">
          <p className="text-xs text-gray-600 uppercase tracking-wider mb-2">Baseline expressions</p>
          <div className="bg-gray-900 rounded-xl p-4 space-y-2">
            {Object.entries(baseline)
              .sort(([, a], [, b]) => b - a)
              .slice(0, 4)
              .map(([k, v]) => (
                <div key={k} className="flex items-center gap-2">
                  <span className="text-gray-500 text-xs w-16 capitalize">{k}</span>
                  <div className="flex-1 h-1.5 bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 rounded-full"
                      style={{ width: `${Math.round(v * 100)}%` }}
                    />
                  </div>
                  <span className="text-gray-500 text-xs w-8 text-right">
                    {Math.round(v * 100)}%
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Audio playback */}
      {audioUrl && (
        <div className="w-full max-w-xs">
          <p className="text-xs text-gray-600 uppercase tracking-wider mb-2">Think-aloud recording</p>
          <audio controls src={audioUrl} className="w-full h-10 rounded-lg" />
        </div>
      )}

      {/* Raw data preview */}
      <div className="w-full max-w-xs">
        <p className="text-xs text-gray-600 uppercase tracking-wider mb-2">Gaze sample</p>
        <pre className="bg-gray-900 rounded-xl p-3 text-xs text-gray-400 overflow-auto max-h-32">
          {JSON.stringify(gazeEvents.slice(0, 5), null, 2)}
        </pre>
      </div>

      <p className="text-gray-600 text-sm text-center max-w-xs">
        Next: wire this data to the AI processing pipeline (Whisper + Claude).
      </p>
    </div>
  )
}

function StatCard({ label, value }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <p className="text-gray-500 text-xs mb-1">{label}</p>
      <p className="text-white font-semibold text-lg tabular-nums">{value}</p>
    </div>
  )
}
