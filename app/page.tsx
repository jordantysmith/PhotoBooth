'use client'

import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'

type Phase = 'idle' | 'recording' | 'preview' | 'phone'

export default function Home() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  const [recordedVideo, setRecordedVideo] = useState<{ blob: Blob; url: string } | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadedVideoPath, setUploadedVideoPath] = useState<string | null>(null)
  const [phone, setPhone] = useState('')
  const [sendingText, setSendingText] = useState(false)

  const liveVideoRef = useRef<HTMLVideoElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      })
      setCameraStream(stream)
      setPhase('recording')
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unknown error'
      alert(`Camera error: ${msg}. Please grant camera and microphone permissions.`)
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && phase === 'recording') {
      mediaRecorderRef.current.stop()
    }
  }

  async function discardVideo() {
    if (uploadedVideoPath) {
      await supabase.storage.from('media').remove([uploadedVideoPath])
    }
    setRecordedVideo(null)
    setUploadedVideoPath(null)
    setPhone('')
    setPhase('idle')
  }

  async function sendVideoLink() {
    if (!uploadedVideoPath || !phone.trim()) return
    setSendingText(true)
    try {
      const {
        data: { publicUrl },
      } = supabase.storage.from('media').getPublicUrl(uploadedVideoPath)

      const res = await fetch('/api/send-sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, videoUrl: publicUrl }),
      })

      if (!res.ok) {
        const { error } = await res.json()
        throw new Error(error || 'Text send failed')
      }

      setRecordedVideo(null)
      setUploadedVideoPath(null)
      setPhone('')
      setPhase('idle')
      alert(`Your confession link has been texted to ${phone}! 💋`)
    } catch (err) {
      alert(`Failed to send: ${err instanceof Error ? err.message : 'Please try again.'}`)
    } finally {
      setSendingText(false)
    }
  }

  // Wire up live stream to video element when recording starts
  useEffect(() => {
    if (phase !== 'recording' || !cameraStream) return

    streamRef.current = cameraStream
    const video = liveVideoRef.current
    if (video) {
      video.srcObject = cameraStream
      video.play().catch(() => {})
    }

    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm'

    const recorder = new MediaRecorder(cameraStream, { mimeType })
    mediaRecorderRef.current = recorder
    const chunks: Blob[] = []

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data)
    }

    recorder.onstop = async () => {
      const blob = new Blob(chunks, { type: 'video/webm' })
      const url = URL.createObjectURL(blob)
      setRecordedVideo({ blob, url })
      setPhase('preview')
      setUploading(true)

      try {
        const fileName = `confession-${Date.now()}.webm`
        const { data, error } = await supabase.storage
          .from('media')
          .upload(fileName, blob, { cacheControl: '3600', upsert: false })

        if (error) throw error
        setUploadedVideoPath(data.path)
      } catch {
        alert('Video recorded but upload failed. Please check your connection.')
      } finally {
        setUploading(false)
      }

      cameraStream.getTracks().forEach((t) => t.stop())
      setCameraStream(null)
    }

    recorder.start()

    return () => {
      // Cleanup if component unmounts mid-recording
    }
  }, [phase, cameraStream])

  // Stop all tracks on unmount
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const isIdle = phase === 'idle'
  const isRecording = phase === 'recording'
  const isPreview = phase === 'preview'
  const isPhone = phase === 'phone'

  return (
    <div className="h-[100dvh] w-screen bg-gradient-to-br from-pink-500 via-orange-400 to-yellow-400 flex flex-col overflow-hidden">
      {/* Subtle pattern overlay */}
      <div
        className="absolute inset-0 opacity-[0.06] pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 20%, #000 2px, transparent 2px), radial-gradient(circle at 80% 80%, #000 2px, transparent 2px)',
          backgroundSize: '50px 50px',
        }}
      />

      {/* Header — compact */}
      <header className="flex-none z-10 text-center pt-3 pb-1 px-4">
        <div className="inline-block bg-gradient-to-r from-pink-600 to-orange-500 p-[2px] rounded-xl shadow-xl">
          <div className="bg-black rounded-xl px-5 py-2">
            <h1
              className="text-xl font-black text-transparent bg-gradient-to-r from-pink-400 via-orange-400 to-yellow-400 bg-clip-text leading-snug"
              style={{ fontFamily: 'Impact, sans-serif' }}
            >
              Leave a Message for Jordan & Dina
            </h1>
            <p className="text-yellow-300 text-xs font-bold tracking-wide">Jersey Shore Style 💋</p>
          </div>
        </div>

        {/* 2000s scrolling marquee */}
        <div
          className="mt-2 overflow-hidden"
          style={{ maskImage: 'linear-gradient(to right, transparent, black 8%, black 92%, transparent)' }}
        >
          <div
            style={{
              animation: 'marquee 22s linear infinite',
              display: 'flex',
              whiteSpace: 'nowrap',
              fontFamily: '"Comic Sans MS", "Chalkboard SE", cursive',
              fontWeight: 'bold',
              fontSize: '13px',
            }}
          >
            {[0, 1].map((i) => (
              <span key={i} className="flex gap-6 pr-6">
                <span style={{ color: '#FF69B4', textShadow: '0 0 6px #FF69B4' }}>✨ spill the tea ☕</span>
                <span style={{ color: '#39FF14', textShadow: '0 0 6px #39FF14' }}>no filter 💅</span>
                <span style={{ color: '#00FFFF', textShadow: '0 0 6px #00FFFF' }}>GTC: gym, tan, confessions 💪</span>
                <span style={{ color: '#FFD700', textShadow: '0 0 6px #FFD700' }}>fist pump approved 👊</span>
                <span style={{ color: '#FF6EC7', textShadow: '0 0 6px #FF6EC7' }}>jersey shore vibes 🌊</span>
                <span style={{ color: '#FF4500', textShadow: '0 0 6px #FF4500' }}>omg no way!! 😱</span>
              </span>
            ))}
          </div>
        </div>
      </header>

      {/* Camera / Video area — fills remaining space */}
      <main className="flex-1 relative min-h-0 px-3 py-2">
        {/* Live camera feed */}
        <video
          ref={liveVideoRef}
          autoPlay
          muted
          playsInline
          className={`w-full h-full object-cover rounded-2xl border-4 shadow-2xl transition-opacity duration-300 ${
            isRecording ? 'opacity-100 border-red-500' : 'opacity-0 absolute inset-3 pointer-events-none'
          }`}
          style={{ transform: 'scaleX(-1)' }}
        />

        {/* Idle placeholder */}
        {isIdle && (
          <div className="w-full h-full rounded-2xl border-4 border-pink-400/60 border-dashed bg-black/40 flex flex-col items-center justify-center gap-4 relative overflow-hidden">
            <div className="text-6xl">🎥</div>
            <p className="text-white/70 text-lg font-bold text-center px-6">
              Tap below to pour your heart out
            </p>

            {/* 2000s sticky notes — corners */}
            <span
              className="absolute top-4 left-4 pointer-events-none select-none"
              style={{
                fontFamily: '"Comic Sans MS", "Chalkboard SE", cursive',
                fontSize: '15px',
                fontWeight: 'bold',
                color: '#FF69B4',
                textShadow: '0 0 8px #FF69B4, 1px 1px 0 rgba(0,0,0,0.6)',
                transform: 'rotate(-8deg)',
                display: 'block',
              }}
            >
              spill the tea ☕
            </span>
            <span
              className="absolute top-4 right-4 pointer-events-none select-none text-right"
              style={{
                fontFamily: '"Comic Sans MS", "Chalkboard SE", cursive',
                fontSize: '15px',
                fontWeight: 'bold',
                color: '#39FF14',
                textShadow: '0 0 8px #39FF14, 1px 1px 0 rgba(0,0,0,0.6)',
                transform: 'rotate(7deg)',
                display: 'block',
              }}
            >
              no filter 💅
            </span>
            <span
              className="absolute bottom-5 left-4 pointer-events-none select-none"
              style={{
                fontFamily: '"Comic Sans MS", "Chalkboard SE", cursive',
                fontSize: '13px',
                fontWeight: 'bold',
                color: '#00FFFF',
                textShadow: '0 0 8px #00FFFF, 1px 1px 0 rgba(0,0,0,0.6)',
                transform: 'rotate(-5deg)',
                display: 'block',
                lineHeight: '1.3',
              }}
            >
              GTC 💪<br />gym, tan,<br />confessions
            </span>
            <span
              className="absolute bottom-5 right-4 pointer-events-none select-none text-right"
              style={{
                fontFamily: '"Comic Sans MS", "Chalkboard SE", cursive',
                fontSize: '15px',
                fontWeight: 'bold',
                color: '#FFD700',
                textShadow: '0 0 8px #FFD700, 1px 1px 0 rgba(0,0,0,0.6)',
                transform: 'rotate(6deg)',
                display: 'block',
              }}
            >
              omg!! 😱
            </span>
          </div>
        )}

        {/* Recorded video playback */}
        {(isPreview || isPhone) && recordedVideo && (
          <video
            src={recordedVideo.url}
            controls={isPreview}
            playsInline
            className={`w-full h-full object-cover rounded-2xl border-4 shadow-2xl ${
              isPhone ? 'opacity-30 border-green-400' : 'border-yellow-400'
            }`}
          />
        )}

        {/* REC badge */}
        {isRecording && (
          <div className="absolute top-4 left-7 flex items-center gap-2 bg-black/70 px-3 py-1.5 rounded-full">
            <span className="w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse inline-block" />
            <span className="text-white text-sm font-black tracking-widest">REC</span>
          </div>
        )}

        {/* Flashing red dot — top right */}
        {isRecording && (
          <div className="absolute top-4 right-7 w-5 h-5">
            <span className="absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75 animate-ping" />
            <span className="relative inline-flex w-5 h-5 rounded-full bg-red-600" />
          </div>
        )}

        {/* Saving badge */}
        {uploading && isPreview && (
          <div className="absolute top-4 right-7 flex items-center gap-2 bg-black/70 px-3 py-1.5 rounded-full">
            <span className="w-2.5 h-2.5 bg-yellow-400 rounded-full animate-spin inline-block" />
            <span className="text-white text-sm font-bold">Saving…</span>
          </div>
        )}

        {/* Phone overlay */}
        {isPhone && (
          <div className="absolute inset-0 flex items-center justify-center px-5">
            <div className="w-full max-w-sm bg-black/90 backdrop-blur-md rounded-2xl p-6 border border-pink-500/40 shadow-2xl">
              <h3 className="text-2xl font-black text-yellow-300 mb-1 text-center">
                Enter Your Number
              </h3>
              <p className="text-white/60 text-sm text-center mb-5">
                We'll text you the link to your confession
              </p>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendVideoLink()}
                placeholder="+1 (555) 000-0000"
                className="w-full px-4 py-4 bg-white/10 border border-white/25 rounded-xl text-white placeholder-white/35 focus:outline-none focus:ring-2 focus:ring-yellow-400 text-lg mb-4"
                autoFocus
              />
              <div className="flex gap-3">
                <button
                  onClick={() => setPhase('preview')}
                  className="flex-1 py-4 bg-gray-700 text-white font-bold text-base rounded-xl active:scale-95 transition-transform"
                >
                  ← Back
                </button>
                <button
                  onClick={sendVideoLink}
                  disabled={!phone.trim() || sendingText}
                  className="flex-1 py-4 bg-gradient-to-r from-green-500 to-blue-500 text-white font-bold text-base rounded-xl disabled:opacity-50 active:scale-95 transition-transform"
                >
                  {sendingText ? 'Sending…' : '📱 Send Link'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Controls — bottom bar */}
      <footer className="flex-none z-10 px-4 pt-2 pb-5">
        {/* Idle: start recording */}
        {isIdle && (
          <button
            onClick={startRecording}
            className="w-full py-5 bg-gradient-to-r from-red-500 to-pink-500 text-white font-black text-2xl rounded-full shadow-2xl active:scale-95 transition-transform"
          >
            🎥 START RECORDING
          </button>
        )}

        {/* Recording: stop */}
        {isRecording && (
          <button
            onClick={stopRecording}
            className="w-full py-5 bg-gradient-to-r from-gray-600 to-gray-700 text-white font-black text-2xl rounded-full shadow-2xl active:scale-95 transition-transform"
          >
            ⏹️ STOP RECORDING
          </button>
        )}

        {/* Preview: discard or send */}
        {isPreview && (
          <div className="flex gap-4">
            <button
              onClick={discardVideo}
              className="flex-1 py-5 bg-gradient-to-r from-gray-600 to-gray-700 text-white font-bold text-lg rounded-2xl shadow-lg active:scale-95 transition-transform"
            >
              🗑️ Discard
            </button>
            <button
              onClick={() => setPhase('phone')}
              disabled={uploading}
              className="flex-1 py-5 bg-gradient-to-r from-pink-500 to-orange-500 text-white font-bold text-lg rounded-2xl shadow-lg disabled:opacity-60 active:scale-95 transition-transform"
            >
              {uploading ? 'Saving…' : '📱 Text Me My Confession'}
            </button>
          </div>
        )}

        {/* Phone stage: hint */}
        {isPhone && (
          <p className="text-center text-white/50 text-sm">
            Your video is saved and ready to share ✨
          </p>
        )}
      </footer>
    </div>
  )
}
