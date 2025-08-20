"use client"

import type React from "react"

import { useState, useEffect, useRef, useCallback } from "react"
import { Phone, PhoneOff, Mic, MicOff, Pause, Play, Volume2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"

interface Client {
  id: string
  name: string
  useCase: string
  webhookUrl: string
  isActive: boolean
  type: "voice" | "chat" | "hybrid" | "multimodal" | "chat-image"
}

interface Message {
  id: string
  type: "user" | "bot"
  content: string
  timestamp: string
  audioUrl?: string
  isPlaying?: boolean
  audioDuration?: number
}

type CallState = "idle" | "connecting" | "ready" | "recording" | "thinking" | "speaking" | "ended"

export default function VoicebotInterface({ client }: { client: Client }) {
  const [callState, setCallState] = useState<CallState>("idle")
  const [isMuted, setIsMuted] = useState(false)
  const [isOnHold, setIsOnHold] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [audioLevel, setAudioLevel] = useState(0)
  const [debugInfo, setDebugInfo] = useState<string>("")
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null)
  const [isVoiceActive, setIsVoiceActive] = useState(false)
  const [recordingDuration, setRecordingDuration] = useState(0)
  const { toast } = useToast()

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const currentAudioRef = useRef<HTMLAudioElement | null>(null)
  const messageAudioRefs = useRef<Map<string, HTMLAudioElement>>(new Map())
  const recordingChunksRef = useRef<BlobPart[]>([])
  const isRecordingRef = useRef<boolean>(false)
  const monitoringRef = useRef<boolean>(false)
  const recordingStartTimeRef = useRef<number>(0)
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null)

  // Initialize audio context
  useEffect(() => {
    if (typeof window !== "undefined") {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)()
    }
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      messageAudioRefs.current.forEach((audio) => {
        audio.pause()
        URL.revokeObjectURL(audio.src)
      })
      messageAudioRefs.current.clear()
      monitoringRef.current = false
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current)
      }
    }
  }, [])

  // Format duration helper
  const formatDuration = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = Math.floor(seconds % 60)
    return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`
  }

  // Get audio duration helper
  const getAudioDuration = (audioUrl: string): Promise<number> => {
    return new Promise((resolve) => {
      const audio = new Audio()
      audio.addEventListener("loadedmetadata", () => resolve(audio.duration))
      audio.addEventListener("error", () => resolve(0))
      audio.src = audioUrl
    })
  }

  // Extract response content
  const extractCleanResponse = (data: any): string => {
    if (typeof data === "string") return data
    if (Array.isArray(data) && data.length > 0) {
      const firstItem = data[0]
      if (typeof firstItem === "string") return firstItem
      if (firstItem.output) return firstItem.output
      if (firstItem.response) return firstItem.response
      if (firstItem.text) return firstItem.text
      if (firstItem.message) return firstItem.message
    }

    const responseFields = ["output", "response", "text", "message", "content", "reply"]
    for (const field of responseFields) {
      if (data[field] && typeof data[field] === "string") {
        return data[field]
      }
    }
    return "I received and processed your voice message."
  }

  // Play/pause message audio
  const toggleMessageAudio = (messageId: string, audioUrl: string) => {
    const existingAudio = messageAudioRefs.current.get(messageId)

    if (playingMessageId && playingMessageId !== messageId) {
      const currentlyPlayingAudio = messageAudioRefs.current.get(playingMessageId)
      if (currentlyPlayingAudio) {
        currentlyPlayingAudio.pause()
        currentlyPlayingAudio.currentTime = 0
      }
      setMessages((prev) => prev.map((msg) => (msg.id === playingMessageId ? { ...msg, isPlaying: false } : msg)))
    }

    if (existingAudio) {
      if (existingAudio.paused) {
        existingAudio.play()
        setPlayingMessageId(messageId)
        setMessages((prev) => prev.map((msg) => (msg.id === messageId ? { ...msg, isPlaying: true } : msg)))
      } else {
        existingAudio.pause()
        existingAudio.currentTime = 0
        setPlayingMessageId(null)
        setMessages((prev) => prev.map((msg) => (msg.id === messageId ? { ...msg, isPlaying: false } : msg)))
      }
    } else {
      const audio = new Audio(audioUrl)
      messageAudioRefs.current.set(messageId, audio)

      audio.onended = () => {
        setPlayingMessageId(null)
        setMessages((prev) => prev.map((msg) => (msg.id === messageId ? { ...msg, isPlaying: false } : msg)))
      }

      audio.onerror = () => {
        console.error("Error playing message audio")
        setPlayingMessageId(null)
        setMessages((prev) => prev.map((msg) => (msg.id === messageId ? { ...msg, isPlaying: false } : msg)))
        toast({
          title: "Audio Error",
          description: "Could not play the audio message",
          variant: "destructive",
        })
      }

      audio.play()
      setPlayingMessageId(messageId)
      setMessages((prev) => prev.map((msg) => (msg.id === messageId ? { ...msg, isPlaying: true } : msg)))
    }
  }

  // Audio level monitoring for visual feedback
  const monitorAudioLevel = useCallback(() => {
    if (!analyserRef.current || !monitoringRef.current) {
      return
    }

    const bufferLength = analyserRef.current.frequencyBinCount
    const dataArray = new Uint8Array(bufferLength)
    analyserRef.current.getByteFrequencyData(dataArray)

    // Calculate average volume for visual feedback
    let sum = 0
    for (let i = 0; i < bufferLength; i++) {
      sum += dataArray[i]
    }
    const average = sum / bufferLength
    const volume = average / 255 // Normalize to 0-1

    setAudioLevel(volume)
    setIsVoiceActive(volume > 0.01) // Visual feedback only

    // Continue monitoring
    if (monitoringRef.current) {
      requestAnimationFrame(monitorAudioLevel)
    }
  }, [])

  // Start recording timer
  const startRecordingTimer = useCallback(() => {
    setRecordingDuration(0)
    recordingTimerRef.current = setInterval(() => {
      setRecordingDuration((prev) => prev + 0.1)
    }, 100)
  }, [])

  // Stop recording timer
  const stopRecordingTimer = useCallback(() => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current)
      recordingTimerRef.current = null
    }
    setRecordingDuration(0)
  }, [])

  // Start recording function
  const startRecording = useCallback(() => {
    if (!mediaRecorderRef.current || isRecordingRef.current || callState !== "ready") {
      return
    }

    try {
      recordingChunksRef.current = []
      recordingStartTimeRef.current = Date.now()
      isRecordingRef.current = true
      setCallState("recording")

      console.log("🎙️ Starting push-to-talk recording...")

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
          recordingChunksRef.current.push(event.data)
        }
      }

      mediaRecorderRef.current.onstop = () => {
        const recordingDuration = Date.now() - recordingStartTimeRef.current
        console.log("⏹️ Recording stopped, duration:", recordingDuration, "ms")

        if (recordingDuration >= 300 && recordingChunksRef.current.length > 0) {
          const audioBlob = new Blob(recordingChunksRef.current, {
            type: mediaRecorderRef.current?.mimeType || "audio/wav",
          })
          console.log("📤 Sending recorded audio:", audioBlob.size, "bytes")
          sendAudioToWebhook(audioBlob)
        } else {
          console.log("⚠️ Recording too short or no data, returning to ready")
          setCallState("ready")
        }
        isRecordingRef.current = false
        stopRecordingTimer()
      }

      mediaRecorderRef.current.onerror = (event) => {
        console.error("❌ MediaRecorder error:", event)
        isRecordingRef.current = false
        setCallState("ready")
        stopRecordingTimer()
      }

      mediaRecorderRef.current.start(100) // Collect data every 100ms
      startRecordingTimer()

      console.log("✅ Push-to-talk recording started")
    } catch (error) {
      console.error("❌ Error starting recording:", error)
      isRecordingRef.current = false
      setCallState("ready")
      stopRecordingTimer()
    }
  }, [startRecordingTimer, stopRecordingTimer, callState])

  // Stop recording function
  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecordingRef.current) {
      try {
        mediaRecorderRef.current.stop()
        console.log("⏹️ Recording stopped by user release")
      } catch (error) {
        console.error("❌ Error stopping recording:", error)
        isRecordingRef.current = false
        setCallState("ready")
        stopRecordingTimer()
      }
    }
  }, [stopRecordingTimer])

  // Handle audio response
  const handleAudioResponse = async (response: Response): Promise<{ played: boolean; audioUrl?: string }> => {
    try {
      console.log("🎵 Handling audio response")

      if (currentAudioRef.current) {
        currentAudioRef.current.pause()
        currentAudioRef.current = null
      }

      const audioBlob = await response.blob()
      if (audioBlob.size === 0) {
        return { played: false }
      }

      const audioUrl = URL.createObjectURL(audioBlob)
      const audio = new Audio()
      currentAudioRef.current = audio

      audio.onended = () => {
        console.log("✅ Audio playback ended - returning to ready mode")
        setCallState("ready")
        currentAudioRef.current = null
      }

      audio.onerror = (e) => {
        console.error("❌ Audio playback error:", e)
        setCallState("ready")
        currentAudioRef.current = null
      }

      audio.src = audioUrl
      await audio.play()
      return { played: true, audioUrl }
    } catch (error) {
      console.error("❌ Error handling audio response:", error)
      setCallState("ready")
      return { played: false }
    }
  }

  // Start call function
  const startCall = async () => {
    try {
      setCallState("connecting")

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 44100,
        },
      })

      console.log("🎤 Microphone access granted")

      if (audioContextRef.current) {
        if (audioContextRef.current.state === "suspended") {
          await audioContextRef.current.resume()
        }

        const source = audioContextRef.current.createMediaStreamSource(stream)
        analyserRef.current = audioContextRef.current.createAnalyser()
        analyserRef.current.fftSize = 2048
        analyserRef.current.smoothingTimeConstant = 0.8
        source.connect(analyserRef.current)

        console.log("🎤 Audio analyser connected")
      }

      mediaRecorderRef.current = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/wav",
      })

      setCallState("ready")

      // Start audio level monitoring for visual feedback
      monitoringRef.current = true
      requestAnimationFrame(monitorAudioLevel)

      toast({
        title: "Voice Bot Ready",
        description: "Hold the record button to speak, release to send!",
      })
    } catch (error) {
      console.error("❌ Error starting call:", error)
      toast({
        title: "Microphone Error",
        description: `Could not access microphone: ${error.message}`,
        variant: "destructive",
      })
      setCallState("idle")
    }
  }

  // End call function
  const endCall = () => {
    monitoringRef.current = false
    stopRecordingTimer()

    if (currentAudioRef.current) {
      currentAudioRef.current.pause()
      currentAudioRef.current = null
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop()
    }

    if (mediaRecorderRef.current?.stream) {
      mediaRecorderRef.current.stream.getTracks().forEach((track) => track.stop())
    }

    isRecordingRef.current = false
    setIsVoiceActive(false)

    messageAudioRefs.current.forEach((audio) => {
      audio.pause()
      audio.currentTime = 0
    })
    setPlayingMessageId(null)
    setMessages((prev) => prev.map((msg) => ({ ...msg, isPlaying: false })))

    setCallState("ended")
    setTimeout(() => setCallState("idle"), 2000)

    toast({
      title: "Voice Bot Deactivated",
      description: "Voice conversation has ended.",
    })
  }

  // Toggle mute
  const toggleMute = () => {
    setIsMuted(!isMuted)
    if (mediaRecorderRef.current?.stream) {
      mediaRecorderRef.current.stream.getAudioTracks().forEach((track) => {
        track.enabled = isMuted
      })
    }
  }

  // Toggle hold
  const toggleHold = () => {
    setIsOnHold(!isOnHold)
    if (isOnHold) {
      setCallState("ready")
      monitoringRef.current = true
      requestAnimationFrame(monitorAudioLevel)
    } else {
      monitoringRef.current = false
      if (mediaRecorderRef.current && isRecordingRef.current) {
        mediaRecorderRef.current.stop()
      }
      setCallState("idle")
    }
  }

  // Send audio to webhook
  const sendAudioToWebhook = async (audioBlob: Blob) => {
    setCallState("thinking")

    try {
      if (!client.webhookUrl || !client.webhookUrl.startsWith("http")) {
        throw new Error("Invalid webhook URL")
      }

      console.log("=== SENDING AUDIO TO WEBHOOK ===")
      console.log("Webhook URL:", client.webhookUrl)
      console.log("Audio blob size:", audioBlob.size, "bytes")

      const formData = new FormData()
      formData.append("audio", audioBlob, "recording.wav")
      formData.append("clientId", client.id)
      formData.append("timestamp", new Date().toISOString())
      formData.append("action", "voice_input")

      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 30000)

      const response = await fetch(client.webhookUrl, {
        method: "POST",
        body: formData,
        signal: controller.signal,
      })

      clearTimeout(timeoutId)

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`Webhook failed: ${response.status} ${response.statusText}`)
      }

      const contentType = response.headers.get("content-type") || ""
      console.log("Response content-type:", contentType)

      setCallState("speaking")

      // Add user message to transcript
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          type: "user",
          content: "[Voice input]",
          timestamp: new Date().toLocaleTimeString(),
        },
      ])

      let audioPlayed = false
      let responseAudioUrl: string | undefined

      // Handle binary audio response
      if (contentType.includes("audio/") || contentType.includes("application/octet-stream")) {
        console.log("🎵 Detected binary audio response")
        const audioResult = await handleAudioResponse(response)
        audioPlayed = audioResult.played
        responseAudioUrl = audioResult.audioUrl

        if (responseAudioUrl) {
          const duration = await getAudioDuration(responseAudioUrl)
          setMessages((prev) => [
            ...prev,
            {
              id: (Date.now() + 1).toString(),
              type: "bot",
              content: "🎵 Audio response",
              timestamp: new Date().toLocaleTimeString(),
              audioUrl: responseAudioUrl,
              audioDuration: duration,
              isPlaying: false,
            },
          ])
        }
      } else {
        // Handle JSON response
        const responseText = await response.text()
        let data
        try {
          data = JSON.parse(responseText)
        } catch (parseError) {
          data = { response: responseText, text: responseText }
        }

        const cleanResponse = extractCleanResponse(data)

        // Try to find base64 audio in JSON response
        if (data.audio_base64 && typeof data.audio_base64 === "string" && data.audio_base64.startsWith("data:audio")) {
          console.log("🎵 Found base64 audio in JSON response")
          const base64Result = await playBase64Audio(data.audio_base64)
          audioPlayed = base64Result.played
          responseAudioUrl = base64Result.audioUrl
        }

        if (responseAudioUrl) {
          const duration = await getAudioDuration(responseAudioUrl)
          setMessages((prev) => [
            ...prev,
            {
              id: (Date.now() + 1).toString(),
              type: "bot",
              content: cleanResponse,
              timestamp: new Date().toLocaleTimeString(),
              audioUrl: responseAudioUrl,
              audioDuration: duration,
              isPlaying: false,
            },
          ])
        } else {
          setMessages((prev) => [
            ...prev,
            {
              id: (Date.now() + 1).toString(),
              type: "bot",
              content: cleanResponse,
              timestamp: new Date().toLocaleTimeString(),
            },
          ])
        }
      }

      if (!audioPlayed) {
        console.log("❌ No audio played, returning to ready")
        setTimeout(() => {
          setCallState("ready")
        }, 2000)
      }

      setDebugInfo(`Response type: ${contentType}, Audio played: ${audioPlayed}`)
    } catch (error) {
      console.error("=== WEBHOOK ERROR ===", error)
      setCallState("ready")

      let userFriendlyMessage = "Failed to connect to webhook"
      if (error.name === "AbortError") {
        userFriendlyMessage = "Request timed out"
      } else if (error.message.includes("Failed to fetch")) {
        userFriendlyMessage = "Cannot reach webhook server"
      } else {
        userFriendlyMessage = error.message
      }

      toast({
        title: "Webhook Connection Failed",
        description: userFriendlyMessage,
        variant: "destructive",
      })

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          type: "bot",
          content: `Connection error: ${userFriendlyMessage}`,
          timestamp: new Date().toLocaleTimeString(),
        },
      ])
    }
  }

  // Play base64 audio
  const playBase64Audio = async (base64Audio: string): Promise<{ played: boolean; audioUrl?: string }> => {
    return new Promise<{ played: boolean; audioUrl?: string }>((resolve) => {
      try {
        console.log("🎵 Playing base64 audio")

        if (currentAudioRef.current) {
          currentAudioRef.current.pause()
        }

        let cleanBase64 = base64Audio
        let mimeType = "audio/wav"

        if (base64Audio.includes(",")) {
          const parts = base64Audio.split(",")
          const header = parts[0]
          cleanBase64 = parts[1]

          const mimeMatch = header.match(/data:([^;]+)/)
          if (mimeMatch) {
            mimeType = mimeMatch[1]
          }
        }

        if (cleanBase64.length < 100) {
          console.error("❌ Base64 data too short")
          resolve({ played: false })
          return
        }

        const binaryString = atob(cleanBase64)
        const bytes = new Uint8Array(binaryString.length)
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i)
        }

        const audioBlob = new Blob([bytes], { type: mimeType })
        const audioUrl = URL.createObjectURL(audioBlob)

        const audio = new Audio()
        currentAudioRef.current = audio

        audio.onended = () => {
          console.log("✅ Base64 audio ended - returning to ready")
          setCallState("ready")
          currentAudioRef.current = null
          resolve({ played: true, audioUrl })
        }

        audio.onerror = (e) => {
          console.error("❌ Base64 audio error:", e)
          URL.revokeObjectURL(audioUrl)
          setCallState("ready")
          currentAudioRef.current = null
          resolve({ played: false })
        }

        audio.src = audioUrl
        audio.load()

        setTimeout(() => {
          const playPromise = audio.play()
          if (playPromise !== undefined) {
            playPromise
              .then(() => {
                console.log("✅ Base64 audio playing")
              })
              .catch((playError) => {
                console.error("❌ Base64 audio play error:", playError)
                URL.revokeObjectURL(audioUrl)
                setCallState("ready")
                currentAudioRef.current = null
                resolve({ played: false })
              })
          }
        }, 100)
      } catch (error) {
        console.error("❌ Error in playBase64Audio:", error)
        setCallState("ready")
        resolve({ played: false })
      }
    })
  }

  // Get state color
  const getStateColor = () => {
    switch (callState) {
      case "ready":
        return "bg-green-500"
      case "recording":
        return "bg-red-500"
      case "thinking":
        return "bg-yellow-500"
      case "speaking":
        return "bg-blue-500"
      case "connecting":
        return "bg-orange-500"
      default:
        return "bg-gray-500"
    }
  }

  // Get state text
  const getStateText = () => {
    switch (callState) {
      case "idle":
        return "Ready to Call"
      case "connecting":
        return "Connecting..."
      case "ready":
        return "Ready to Record"
      case "recording":
        return `Recording ${recordingDuration.toFixed(1)}s`
      case "thinking":
        return "Processing..."
      case "speaking":
        return "Speaking"
      case "ended":
        return "Call Ended"
      default:
        return "Unknown"
    }
  }

  // Handle mouse/touch events for push-to-talk
  const handleRecordStart = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault()
    if (callState === "ready") {
      startRecording()
    }
  }

  const handleRecordEnd = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault()
    if (callState === "recording") {
      stopRecording()
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Call Interface */}
        <Card className="p-6">
          <CardContent className="space-y-6">
            {/* Status Display */}
            <div className="text-center">
              <Badge className={`${getStateColor()} text-white px-4 py-2 text-lg`}>{getStateText()}</Badge>
              {debugInfo && <p className="text-xs text-gray-500 mt-2">{debugInfo}</p>}
              {callState === "ready" && (
                <p className="text-sm text-green-600 mt-2">🎤 Hold the button below to record</p>
              )}
              {callState === "recording" && (
                <p className="text-sm text-red-600 mt-2 animate-pulse">
                  🔴 Recording... Release to send ({recordingDuration.toFixed(1)}s)
                </p>
              )}
            </div>

            {/* Animated Microphone */}
            <div className="flex justify-center">
              <div className="relative">
                {/* Ready state animation */}
                {callState === "ready" && (
                  <>
                    <div
                      className="absolute inset-0 rounded-full bg-green-400 animate-pulse opacity-20"
                      style={{ animation: "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite" }}
                    />
                    <div
                      className="absolute inset-0 rounded-full bg-green-300 animate-ping opacity-10"
                      style={{ animation: "ping 3s cubic-bezier(0, 0, 0.2, 1) infinite" }}
                    />
                  </>
                )}

                {/* Recording state animation with audio visualization */}
                {callState === "recording" && (
                  <>
                    <div
                      className="absolute inset-0 rounded-full bg-red-400 animate-ping opacity-30"
                      style={{
                        animation: "ping 0.8s cubic-bezier(0, 0, 0.2, 1) infinite",
                        transform: `scale(${1 + audioLevel * 0.5})`,
                      }}
                    />
                    <div
                      className="absolute inset-0 rounded-full bg-red-500 animate-pulse opacity-40"
                      style={{ animation: "pulse 1s cubic-bezier(0.4, 0, 0.6, 1) infinite" }}
                    />
                  </>
                )}

                {/* Enhanced thinking animation */}
                {callState === "thinking" && (
                  <>
                    <div className="absolute inset-0 rounded-full border-4 border-yellow-400 border-t-transparent animate-spin" />
                    <div
                      className="absolute inset-0 rounded-full bg-yellow-400 animate-pulse opacity-20"
                      style={{ animation: "pulse 1.5s cubic-bezier(0.4, 0, 0.6, 1) infinite" }}
                    />
                  </>
                )}

                {/* Enhanced speaking animation */}
                {callState === "speaking" && (
                  <div className="absolute inset-0">
                    {[...Array(4)].map((_, i) => (
                      <div
                        key={i}
                        className="absolute inset-0 rounded-full bg-blue-400 animate-pulse opacity-20"
                        style={{
                          animationDelay: `${i * 0.2}s`,
                          transform: `scale(${1 + i * 0.1})`,
                          animation: `pulse ${1 + i * 0.3}s cubic-bezier(0.4, 0, 0.6, 1) infinite`,
                        }}
                      />
                    ))}
                  </div>
                )}

                {/* Enhanced microphone icon with glow */}
                <div
                  className={`w-24 h-24 rounded-full flex items-center justify-center ${getStateColor()} transition-all duration-500 transform hover:scale-110`}
                  style={{
                    boxShadow:
                      callState === "ready"
                        ? "0 0 30px rgba(34, 197, 94, 0.5), 0 0 60px rgba(34, 197, 94, 0.3)"
                        : callState === "recording"
                          ? "0 0 30px rgba(239, 68, 68, 0.5), 0 0 60px rgba(239, 68, 68, 0.3)"
                          : callState === "speaking"
                            ? "0 0 30px rgba(59, 130, 246, 0.5), 0 0 60px rgba(59, 130, 246, 0.3)"
                            : callState === "thinking"
                              ? "0 0 30px rgba(245, 158, 11, 0.5), 0 0 60px rgba(245, 158, 11, 0.3)"
                              : "none",
                  }}
                >
                  {callState === "speaking" ? (
                    <Volume2 className="w-12 h-12 text-white animate-pulse" />
                  ) : (
                    <Mic className="w-12 h-12 text-white" />
                  )}
                </div>
              </div>
            </div>

            {/* Audio Level Visualizer */}
            {callState === "recording" && (
              <div className="flex justify-center items-end space-x-1 h-16">
                {[...Array(25)].map((_, i) => (
                  <div
                    key={i}
                    className="w-2 rounded-t transition-all duration-150 ease-out bg-red-500"
                    style={{
                      height: `${Math.max(4, audioLevel * 60 + Math.random() * 20)}px`,
                      animationDelay: `${i * 50}ms`,
                      transform: `scaleY(${0.3 + audioLevel + Math.random() * 0.7})`,
                      boxShadow: "0 0 10px rgba(239, 68, 68, 0.3)",
                    }}
                  />
                ))}
              </div>
            )}

            {/* Call Controls */}
            <div className="flex justify-center space-x-4">
              {callState === "idle" ? (
                <Button
                  onClick={startCall}
                  className="bg-green-600 hover:bg-green-700 text-white px-8 py-4 rounded-full transform transition-all duration-300 hover:scale-110 hover:shadow-2xl active:scale-95"
                  size="lg"
                >
                  <Phone className="w-6 h-6 mr-2 animate-pulse" />
                  Activate Voice Bot
                </Button>
              ) : (
                <>
                  <Button
                    onClick={toggleMute}
                    variant={isMuted ? "destructive" : "outline"}
                    size="lg"
                    className="rounded-full transform transition-all duration-200 hover:scale-110 active:scale-95"
                  >
                    {isMuted ? <MicOff className="w-5 h-5 animate-bounce" /> : <Mic className="w-5 h-5" />}
                  </Button>

                  <Button
                    onClick={toggleHold}
                    variant={isOnHold ? "secondary" : "outline"}
                    size="lg"
                    className="rounded-full transform transition-all duration-200 hover:scale-110 active:scale-95"
                  >
                    {isOnHold ? <Play className="w-5 h-5 animate-pulse" /> : <Pause className="w-5 h-5" />}
                  </Button>

                  <Button
                    onClick={endCall}
                    variant="destructive"
                    size="lg"
                    className="rounded-full px-8 transform transition-all duration-200 hover:scale-110 active:scale-95"
                  >
                    <PhoneOff className="w-5 h-5 mr-2" />
                    End Call
                  </Button>
                </>
              )}
            </div>

            {/* Push-to-Talk Button */}
            {callState === "ready" && (
              <div className="flex justify-center">
                <Button
                  onMouseDown={handleRecordStart}
                  onMouseUp={handleRecordEnd}
                  onMouseLeave={handleRecordEnd}
                  onTouchStart={handleRecordStart}
                  onTouchEnd={handleRecordEnd}
                  className="bg-red-600 hover:bg-red-700 text-white px-12 py-6 rounded-full text-lg font-semibold transform transition-all duration-200 hover:scale-110 active:scale-95 select-none"
                  style={{ userSelect: "none" }}
                >
                  <Mic className="w-6 h-6 mr-3" />
                  Hold to Record
                </Button>
              </div>
            )}

            {callState === "recording" && (
              <div className="flex justify-center">
                <Button
                  onMouseUp={handleRecordEnd}
                  onMouseLeave={handleRecordEnd}
                  onTouchEnd={handleRecordEnd}
                  className="bg-red-700 text-white px-12 py-6 rounded-full text-lg font-semibold animate-pulse select-none"
                  style={{ userSelect: "none" }}
                >
                  <MicOff className="w-6 h-6 mr-3" />
                  Release to Send
                </Button>
              </div>
            )}

            {/* Instructions */}
            {callState === "ready" && (
              <div className="text-center space-y-2">
                <p className="text-sm text-gray-600">🎤 Voice bot is ready</p>
                <p className="text-xs text-gray-500">Hold the red button to record, release to send instantly!</p>
                <p className="text-xs text-blue-500">Audio Level: {(audioLevel * 100).toFixed(1)}%</p>
              </div>
            )}

            {callState === "recording" && (
              <div className="text-center space-y-2">
                <p className="text-sm text-red-600 animate-pulse">🔴 Recording your voice...</p>
                <p className="text-xs text-gray-500">Release the button to send immediately</p>
                <p className="text-xs text-blue-500">Duration: {recordingDuration.toFixed(1)}s</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Transcript */}
        <Card className="p-6">
          <CardContent>
            <h3 className="text-lg font-semibold mb-4">Real-Time Transcript</h3>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {messages.length === 0 ? (
                <p className="text-gray-500 text-center py-8">Conversation transcript will appear here...</p>
              ) : (
                messages.map((message, index) => (
                  <div
                    key={message.id}
                    className={`flex ${message.type === "user" ? "justify-end" : "justify-start"} animate-in slide-in-from-bottom-2 duration-500`}
                    style={{ animationDelay: `${index * 150}ms` }}
                  >
                    <div
                      className={`max-w-xs px-4 py-2 rounded-lg transform transition-all duration-300 hover:scale-105 ${
                        message.type === "user"
                          ? "bg-blue-600 text-white hover:shadow-lg"
                          : "bg-gray-200 text-gray-900 hover:shadow-md"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <p className="text-sm">{message.content}</p>
                          <p className="text-xs opacity-70 mt-1">{message.timestamp}</p>
                        </div>
                        {/* Audio playback button for bot messages with audio */}
                        {message.type === "bot" && message.audioUrl && (
                          <div className="ml-2 flex items-center gap-1">
                            {/* Duration display */}
                            {message.audioDuration && (
                              <span className="text-xs opacity-70 mr-1">{formatDuration(message.audioDuration)}</span>
                            )}
                            {/* Play/Pause button */}
                            <Button
                              size="sm"
                              variant="ghost"
                              className="p-1 h-6 w-6"
                              onClick={() => toggleMessageAudio(message.id, message.audioUrl!)}
                            >
                              {message.isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
