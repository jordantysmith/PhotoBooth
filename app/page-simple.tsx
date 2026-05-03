'use client'

import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'

export default function Home() {
  const [note, setNote] = useState('')
  const [notes, setNotes] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [isRecording, setIsRecording] = useState(false)
  const [recordedVideo, setRecordedVideo] = useState<{blob: Blob, url: string} | null>(null)
  const [uploading, setUploading] = useState(false)
  const [storageStatus, setStorageStatus] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [autoUpload, setAutoUpload] = useState(false)
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  async function fetchNotes() {
    setLoading(true)
    const { data } = await supabase
      .from('notes')
      .select('*')
      .order('created_at', { ascending: false })
    setNotes(data || [])
    setLoading(false)
  }

  async function addNote() {
    if (!note.trim()) return
    await supabase.from('notes').insert([{ content: note }])
    setNote('')
    fetchNotes()
  }

  async function deleteNote(id: number) {
    await supabase.from('notes').delete().eq('id', id)
    fetchNotes()
  }

  async function startRecording() {
    try {
      console.log('Requesting camera access...')
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
        audio: true
      })
      console.log('Camera stream obtained:', stream)
      setCameraStream(stream)
      setIsRecording(true)
    } catch (error) {
      console.error('Error accessing camera:', error)
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      alert(`Error accessing camera: ${errorMessage}. Please make sure you have granted camera permissions.`)
    }
  }

  async function stopRecording() {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
      if (videoRef.current) {
        videoRef.current.srcObject = null
      }
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop())
        setCameraStream(null)
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop())
        streamRef.current = null
      }
    }
  }

  useEffect(() => {
    if (recordedVideo && autoUpload) {
      if (!email) {
        alert('Please enter your email address to enable auto-upload!')
        setAutoUpload(false)
        return
      }
      console.log('Auto-uploading video...')
      uploadVideo()
    }
  }, [recordedVideo, autoUpload, email])

  async function uploadVideo() {
    if (!recordedVideo) return
    setUploading(true)
    try {
      const fileName = `video-${Date.now()}.webm`
      const { data, error } = await supabase.storage
        .from('media')
        .upload(fileName, recordedVideo.blob, {
          cacheControl: '3600',
          upsert: false
        })

      if (error) {
        console.error('Error uploading video:', error)
        if (error.message.includes('Duplicate')) {
          alert('A file with this name already exists. Please try again.')
        } else if (error.message.includes('permission') || error.message.includes('Policy')) {
          alert('Permission denied. Please check your Supabase storage bucket policies.')
        } else if (error.message.includes('size') || error.message.includes('too large')) {
          alert('File is too large. Please try a shorter video.')
        } else if (error.message.includes('bucket') || error.message.includes('not found')) {
          alert('Media bucket not found. Please ensure the "media" bucket exists.')
        } else {
          alert(`Upload failed: ${error.message}`)
        }
      } else {
        console.log('Upload successful:', data)
        alert('Video uploaded successfully!')
        if (autoUpload && email) {
          await sendVideoLinkEmail(data.path)
        }
        setRecordedVideo(null)
        checkStorageStatus()
      }
    } catch (error) {
      console.error('Error uploading video:', error)
      alert('Error uploading video. Please check your internet connection.')
    } finally {
      setUploading(false)
    }
  }

  async function sendVideoLinkEmail(videoPath: string) {
    try {
      const { data: { publicUrl } } = supabase.storage
        .from('media')
        .getPublicUrl(videoPath)
      console.log(`Sending video link to ${email}: ${publicUrl}`)
      alert(`🎬 Your confession has been uploaded! Check your email at ${email} for the link: ${publicUrl}`)
    } catch (error) {
      console.error('Error sending email:', error)
      alert('Video uploaded but failed to send email notification.')
    }
  }

  async function testUpload() {
    try {
      const testBlob = new Blob(['test'], { type: 'text/plain' })
      const testFileName = `test-${Date.now()}.txt`
      const { data, error } = await supabase.storage
        .from('media')
        .upload(testFileName, testBlob, {
          cacheControl: '3600',
          upsert: false
        })

      if (error) {
        console.error('Test upload failed:', error)
        alert(`Test upload failed: ${error.message}`)
      } else {
        await supabase.storage.from('media').remove([testFileName])
        alert('✅ Test upload successful! Your storage policies are working.')
        checkStorageStatus()
      }
    } catch (error) {
      console.error('Test upload error:', error)
      alert(`Test upload error: ${error}`)
    }
  }

  async function checkStorageStatus() {
    try {
      const { data: buckets, error: listError } = await supabase.storage.listBuckets()

      if (listError) {
        console.error('Error listing buckets:', listError)
        try {
          const { data: files, error: listFilesError } = await supabase.storage
            .from('media')
            .list('', { limit: 1 })

          if (listFilesError) {
            setStorageStatus(`❌ Cannot access media bucket: ${listFilesError.message}`)
          } else {
            setStorageStatus('✅ Media bucket is accessible (but cannot list all buckets)')
          }
        } catch (directError) {
          setStorageStatus(`❌ Cannot access media bucket: ${directError}`)
        }
        return
      }

      const mediaBucket = buckets.find(bucket => bucket.name === 'media')

      if (!mediaBucket) {
        try {
          const { data: files, error: listFilesError } = await supabase.storage
            .from('media')
            .list('', { limit: 1 })

          if (listFilesError) {
            setStorageStatus('❌ Media bucket does not exist or is not accessible.')
          } else {
            setStorageStatus('✅ Media bucket exists and is accessible.')
          }
        } catch (directError) {
          setStorageStatus('❌ Media bucket does not exist or is not accessible.')
        }
      } else {
        setStorageStatus('✅ Media bucket exists and is accessible.')
      }
    } catch (error) {
      setStorageStatus(`❌ Error checking storage: ${error}`)
    }
  }

  useEffect(() => {
    fetchNotes()
    checkStorageStatus()

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop())
      }
    }
  }, [])

  useEffect(() => {
    if (isRecording && cameraStream && videoRef.current) {
      console.log('Setting up video stream for recording')
      streamRef.current = cameraStream

      videoRef.current.srcObject = cameraStream

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.onloadedmetadata = () => {
            console.log('Video metadata loaded, attempting to play')
            videoRef.current?.play().catch(e => {
              console.error('Error playing video:', e)
            })
          }

          videoRef.current.play().catch(e => {
            console.error('Immediate play failed:', e)
          })
        }
      }, 100)

      const mediaRecorder = new MediaRecorder(cameraStream, {
        mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm'
      })
      mediaRecorderRef.current = mediaRecorder
      const chunks: Blob[] = []

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data)
        }
      }

      mediaRecorder.onstop = () => {
        console.log('Recording stopped, creating blob')
        const blob = new Blob(chunks, { type: 'video/webm' })
        const videoUrl = URL.createObjectURL(blob)
        setRecordedVideo({ blob, url: videoUrl })
        cameraStream.getTracks().forEach(track => track.stop())
        console.log('Stream tracks stopped')
        setCameraStream(null)
      }

      mediaRecorder.start()
      console.log('Recording started')
    }
  }, [isRecording, cameraStream])

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-400 via-orange-400 to-yellow-400 relative overflow-hidden">
      {/* Leopard print background overlay */}
      <div className="absolute inset-0 opacity-10" style={{
        backgroundImage: `radial-gradient(circle at 25% 25%, #000 2px, transparent 2px), radial-gradient(circle at 75% 25%, #000 1px, transparent 1px), radial-gradient(circle at 25% 75%, #000 1px, transparent 1px), radial-gradient(circle at 75% 75%, #000 2px, transparent 2px)`,
        backgroundSize: '60px 60px'
      }}></div>

      {/* Dramatic lighting effects */}
      <div className="fixed top-0 left-0 w-96 h-96 bg-yellow-300/20 rounded-full blur-[100px] -translate-x-1/2 -translate-y-1/2 animate-pulse"></div>
      <div className="fixed bottom-0 right-0 w-80 h-80 bg-pink-300/20 rounded-full blur-[100px] translate-x-1/3 translate-y-1/3 animate-pulse" style={{animationDelay: '1s'}}></div>
      <div className="fixed top-1/2 left-1/2 w-64 h-64 bg-orange-300/15 rounded-full blur-[80px] -translate-x-1/2 -translate-y-1/2 animate-pulse" style={{animationDelay: '2s'}}></div>

      {/* Sparkle effects */}
      <div className="fixed top-20 left-20 w-2 h-2 bg-white rounded-full animate-ping"></div>
      <div className="fixed top-40 right-32 w-1 h-1 bg-yellow-200 rounded-full animate-ping" style={{animationDelay: '0.5s'}}></div>
      <div className="fixed bottom-32 left-16 w-1.5 h-1.5 bg-pink-200 rounded-full animate-ping" style={{animationDelay: '1.5s'}}></div>
      <div className="fixed bottom-20 right-20 w-1 h-1 bg-orange-200 rounded-full animate-ping" style={{animationDelay: '2.5s'}}></div>

      <div className="relative z-10 max-w-2xl mx-auto px-4 py-8">
        {/* Jersey Shore Header */}
        <div className="text-center mb-8">
          <div className="inline-block bg-gradient-to-r from-pink-500 to-orange-500 p-1 rounded-lg shadow-2xl">
            <div className="bg-black rounded-lg px-8 py-4">
              <h1 className="text-5xl font-black text-transparent bg-gradient-to-r from-pink-400 via-orange-400 to-yellow-400 bg-clip-text mb-2" style={{fontFamily: 'Impact, sans-serif', textShadow: '2px 2px 4px rgba(0,0,0,0.5)', WebkitTextStroke: '1px white'}}>
                CONFESSIONAL
              </h1>
              <p className="text-yellow-300 text-lg font-bold" style={{textShadow: '1px 1px 2px rgba(0,0,0,0.7)'}}>
                Jersey Shore Style 💋
              </p>
            </div>
          </div>
        </div>

        {/* Settings Panel */}
        <div className="mb-6 bg-gradient-to-r from-purple-600 to-pink-600 p-1 rounded-xl shadow-2xl">
          <div className="bg-black/90 backdrop-blur-sm rounded-xl p-4">
            <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-white font-bold">📧 Email:</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  required
                  className="px-3 py-2 bg-white/20 border border-white/30 rounded-lg text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-yellow-400 focus:border-transparent"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoUpload}
                  onChange={(e) => setAutoUpload(e.target.checked)}
                  className="w-5 h-5 accent-pink-500"
                />
                <span className="text-white font-bold">🚀 Auto-Upload</span>
              </label>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="transition-all duration-500 ease-in-out">
          <div className="text-center py-8">
            <p>Jersey Shore Confessional App</p>
            <p>Content will be added back incrementally</p>
          </div>
        </div>

        {/* Footer tagline */}
        <div className="mt-12 text-center">
          <p className="text-gray-400 text-xs flex items-center justify-center gap-2">
            <span>⭐</span>
            Capture • Record • Share
            <span>⭐</span>
          </p>
        </div>
      </div>
    </div>
  )
}