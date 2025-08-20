"use client"

import type React from "react"

import { useState, useEffect, useRef, useCallback } from "react"
import { Phone, PhoneOff, Mic, MicOff, Pause, Play, Volume2, Send, Loader2, ImageIcon, X, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { useToast } from "@/hooks/use-toast"

interface Client {
  id: string
  name: string
  useCase: string
  webhookUrl: string
  isActive: boolean
  type: "voice" | "chat" | "hybrid" | "multimodal" | "chat-image"
  branding?: {
    primaryColor?: string
    secondaryColor?: string
    backgroundColor?: string
    textColor?: string
    userMessageColor?: string
    botMessageColor?: string
    borderRadius?: string
    fontFamily?: string
    logo?: string
  }
}

interface Message {
  id: string
  type: "user" | "bot"
  content: string
  timestamp: string
  inputType: "voice" | "text" | "image"
  isTyping?: boolean
  audioBlob?: Blob
  audioUrl?: string
  isPlaying?: boolean
  duration?: number
  hasAudioResponse?: boolean
  imageUrl?: string
  imageFile?: File
}

type CallState = "idle" | "connecting" | "ready" | "recording" | "thinking" | "speaking" | "ended"

export default function MultimodalBotInterface({ client }: { client: Client }) {
  // Get branding settings with defaults
  const branding = {
    primaryColor: "#3b82f6",
    secondaryColor: "#1d4ed8",
    backgroundColor: "#ffffff",
    textColor: "#1f2937",
    botMessageColor: "#f3f4f6",
    userMessageColor: "#3b82f6",
    borderRadius: "8px",
    fontFamily: "Inter, sans-serif",
    ...client.branding,
  }

  const [callState, setCallState] = useState<CallState>("idle")
  const [isMuted, setIsMuted] = useState(false)
  const [isOnHold, setIsOnHold] = useState(false)
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      type: "bot",
      content: `Hello! I'm ${client.name}. You can talk to me, type messages, or send images.`,
      timestamp: new Date().toLocaleTimeString(),
      inputType: "text",
    },
  ])
  const [audioLevel, setAudioLevel] = useState(0)
  const [debugInfo, setDebugInfo] = useState<string>("")
  const [inputValue, setInputValue] = useState("")
  const [isTextLoading, setIsTextLoading] = useState(false)
  const [recordingDuration, setRecordingDuration] = useState(0)
  const [isRecording, setIsRecording] = useState(false)
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null)
  const [selectedImage, setSelectedImage] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const { toast } = useToast()

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const currentAudioRef = useRef<HTMLAudioElement | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messageAudioRefs = useRef<Map<string, HTMLAudioElement>>(new Map())
  const fileInputRef = useRef<HTMLInputElement>(null)

  const recordingChunksRef = useRef<BlobPart[]>([])
  const isRecordingRef = useRef<boolean>(false)
  const monitoringRef = useRef<boolean>(false)
  const recordingStartTimeRef = useRef<number>(0)
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null)

  const hasVoiceCapability = client.type === "multimodal"

  // Initialize audio context for visualization
  useEffect(() => {
    if (typeof window !== "undefined" && hasVoiceCapability) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)()
    }
  }, [hasVoiceCapability])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  // Handle image selection
  const handleImageSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        // 10MB limit
        toast({
          title: "File too large",
          description: "Please select an image smaller than 10MB",
          variant: "destructive",
        })
        return
      }

      if (!file.type.startsWith("image/")) {
        toast({
          title: "Invalid file type",
          description: "Please select an image file",
          variant: "destructive",
        })
        return
      }

      setSelectedImage(file)
      const reader = new FileReader()
      reader.onload = (e) => {
        setImagePreview(e.target?.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  // Clear selected image
  const clearSelectedImage = () => {
    setSelectedImage(null)
    setImagePreview(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  // Function to calculate audio duration
  const calculateAudioDuration = (audioBlob: Blob): Promise<number> => {
    return new Promise((resolve) => {
      const audio = new Audio()
      const url = URL.createObjectURL(audioBlob)

      audio.onloadedmetadata = () => {
        URL.revokeObjectURL(url)
        resolve(audio.duration)
      }

      audio.onerror = () => {
        URL.revokeObjectURL(url)
        resolve(0)
      }

      audio.src = url
    })
  }

  // Function to play/pause voice message
  const toggleVoiceMessagePlayback = async (messageId: string, audioBlob: Blob) => {
    const existingAudio = messageAudioRefs.current.get(messageId)

    // If audio is currently playing, pause it
    if (existingAudio && !existingAudio.paused) {
      existingAudio.pause()
      setPlayingMessageId(null)
      setMessages((prev) => prev.map((msg) => (msg.id === messageId ? { ...msg, isPlaying: false } : msg)))
      return
    }

    // Stop any other playing audio
    messageAudioRefs.current.forEach((audio, id) => {
      if (!audio.paused) {
        audio.pause()
        setMessages((prev) => prev.map((msg) => (msg.id === id ? { ...msg, isPlaying: false } : msg)))
      }
    })

    // Create new audio element if it doesn't exist
    let audio = existingAudio
    if (!audio) {
      audio = new Audio()
      const audioUrl = URL.createObjectURL(audioBlob)
      audio.src = audioUrl
      messageAudioRefs.current.set(messageId, audio)

      audio.onended = () => {
        setPlayingMessageId(null)
        setMessages((prev) => prev.map((msg) => (msg.id === messageId ? { ...msg, isPlaying: false } : msg)))
        URL.revokeObjectURL(audioUrl)
        messageAudioRefs.current.delete(messageId)
      }

      audio.onerror = () => {
        setPlayingMessageId(null)
        setMessages((prev) => prev.map((msg) => (msg.id === messageId ? { ...msg, isPlaying: false } : msg)))
        URL.revokeObjectURL(audioUrl)
        messageAudioRefs.current.delete(messageId)
      }
    }

    // Play the audio
    try {
      await audio.play()
      setPlayingMessageId(messageId)
      setMessages((prev) => prev.map((msg) => (msg.id === messageId ? { ...msg, isPlaying: true } : msg)))
    } catch (error) {
      console.error("Error playing voice message:", error)
      toast({
        title: "Playback Error",
        description: "Could not play voice message",
        variant: "destructive",
      })
    }
  }

  // Function to extract clean response from various response formats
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

    return "I received and processed your message."
  }

  // Function to extract transcript from response
  const extractTranscript = (data: any): string => {
    const transcriptFields = ["transcript", "transcription", "speech_to_text", "recognized_text", "stt_result"]
    for (const field of transcriptFields) {
      if (data[field] && typeof data[field] === "string") {
        return data[field]
      }
    }
    return "[Voice input]"
  }

  // Function to handle n8n binary audio response directly
  const handleN8nAudioResponse = async (response: Response, messageId: string): Promise<boolean> => {
    try {
      console.log("🎵 === HANDLING N8N BINARY AUDIO ===")

      // Stop any currently playing audio
      if (currentAudioRef.current) {
        currentAudioRef.current.pause()
        currentAudioRef.current = null
      }

      // Get the response as blob directly
      const audioBlob = await response.blob()
      console.log("🎵 Audio blob size:", audioBlob.size, "bytes")

      if (audioBlob.size === 0) {
        console.log("❌ Empty audio blob")
        return false
      }

      // Calculate duration and store the audio blob for the bot message
      const duration = await calculateAudioDuration(audioBlob)

      // Update the bot message with audio blob and duration
      setMessages((prev) =>
        prev.map((msg) => (msg.id === messageId ? { ...msg, audioBlob, duration, hasAudioResponse: true } : msg)),
      )

      // Create audio URL from blob for immediate playback
      const audioUrl = URL.createObjectURL(audioBlob)
      const audio = new Audio()
      currentAudioRef.current = audio

      audio.onended = () => {
        console.log("✅ Audio playback ended - returning to ready mode")
        URL.revokeObjectURL(audioUrl)
        if (hasVoiceCapability) {
          setCallState("ready")
        }
        currentAudioRef.current = null
      }

      audio.onerror = (e) => {
        console.error("❌ Audio error:", e)
        URL.revokeObjectURL(audioUrl)
        if (hasVoiceCapability) {
          setCallState("ready")
        }
        currentAudioRef.current = null
      }

      audio.src = audioUrl
      audio.load()

      const playPromise = audio.play()
      if (playPromise !== undefined) {
        await playPromise
        return true
      }

      return false
    } catch (error) {
      console.error("❌ Error handling n8n audio:", error)
      if (hasVoiceCapability) {
        setCallState("ready")
      }
      return false
    }
  }

  const playBase64Audio = async (base64Audio: string, messageId: string): Promise<boolean> => {
    return new Promise<boolean>((resolve) => {
      try {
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
          resolve(false)
          return
        }

        const binaryString = atob(cleanBase64)
        const bytes = new Uint8Array(binaryString.length)
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i)
        }

        const audioBlob = new Blob([bytes], { type: mimeType })

        // Calculate duration and store the audio blob for the bot message
        calculateAudioDuration(audioBlob).then((duration) => {
          setMessages((prev) =>
            prev.map((msg) => (msg.id === messageId ? { ...msg, audioBlob, duration, hasAudioResponse: true } : msg)),
          )
        })

        const audioUrl = URL.createObjectURL(audioBlob)

        const audio = new Audio()
        currentAudioRef.current = audio

        audio.onended = () => {
          URL.revokeObjectURL(audioUrl)
          if (hasVoiceCapability) {
            setCallState("ready")
          }
          currentAudioRef.current = null
          resolve(true)
        }

        audio.onerror = () => {
          URL.revokeObjectURL(audioUrl)
          if (hasVoiceCapability) {
            setCallState("ready")
          }
          currentAudioRef.current = null
          resolve(false)
        }

        audio.src = audioUrl
        audio.load()

        setTimeout(() => {
          const playPromise = audio.play()
          if (playPromise !== undefined) {
            playPromise.catch(() => {
              URL.revokeObjectURL(audioUrl)
              if (hasVoiceCapability) {
                setCallState("ready")
              }
              currentAudioRef.current = null
              resolve(false)
            })
          }
        }, 100)
      } catch (error) {
        if (hasVoiceCapability) {
          setCallState("ready")
        }
        resolve(false)
      }
    })
  }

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

  // Send to webhook function
  const sendToWebhook = useCallback(
    async (content: string, inputType: "voice" | "text" | "image", audioBlob?: Blob, imageFile?: File) => {
      const isVoiceInput = inputType === "voice"
      const isImageInput = inputType === "image"

      if (isVoiceInput && hasVoiceCapability) {
        setCallState("thinking")
      } else {
        setIsTextLoading(true)
      }

      try {
        if (!client.webhookUrl || !client.webhookUrl.startsWith("http")) {
          throw new Error("Invalid webhook URL. Please check the webhook configuration.")
        }

        let requestBody: FormData | string
        let headers: Record<string, string> = {}

        if (isVoiceInput && audioBlob) {
          // Voice input - send as FormData
          const formData = new FormData()
          formData.append("audio", audioBlob, "recording.wav")
          formData.append("clientId", client.id)
          formData.append("timestamp", new Date().toISOString())
          formData.append("action", "voice_input")
          requestBody = formData
        } else if (isImageInput && imageFile) {
          // Image input - send as FormData
          const formData = new FormData()
          formData.append("image", imageFile)
          formData.append("message", content)
          formData.append("clientId", client.id)
          formData.append("timestamp", new Date().toISOString())
          formData.append("action", "image_input")
          requestBody = formData
        } else {
          // Text input - send as JSON
          const payload = {
            message: content,
            clientId: client.id,
            timestamp: new Date().toISOString(),
            action: "chat_input",
            type: "text",
          }
          requestBody = JSON.stringify(payload)
          headers = {
            "Content-Type": "application/json",
            Accept: "application/json",
          }
        }

        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), 30000)

        const response = await fetch(client.webhookUrl, {
          method: "POST",
          headers,
          body: requestBody,
          signal: controller.signal,
        })

        clearTimeout(timeoutId)

        if (!response.ok) {
          const errorText = await response.text()
          throw new Error(`Webhook failed: ${response.status} ${response.statusText}`)
        }

        // Calculate audio duration for voice messages
        let audioDuration = 0
        if (isVoiceInput && audioBlob) {
          audioDuration = await calculateAudioDuration(audioBlob)
        }

        // Create image URL for image messages
        let imageUrl = ""
        if (isImageInput && imageFile) {
          imageUrl = URL.createObjectURL(imageFile)
        }

        // Add user message to transcript
        const userMessage: Message = {
          id: Date.now().toString(),
          type: "user",
          content: isVoiceInput ? extractTranscript({ transcript: content }) : content,
          timestamp: new Date().toLocaleTimeString(),
          inputType,
          audioBlob: isVoiceInput ? audioBlob : undefined,
          duration: isVoiceInput ? audioDuration : undefined,
          imageUrl: isImageInput ? imageUrl : undefined,
          imageFile: isImageInput ? imageFile : undefined,
        }

        setMessages((prev) => [...prev, userMessage])

        if (isVoiceInput && hasVoiceCapability) {
          setCallState("speaking")
        } else {
          // Add typing indicator for text/image
          const typingMessage: Message = {
            id: "typing",
            type: "bot",
            content: "",
            timestamp: "",
            inputType: "text",
            isTyping: true,
          }
          setMessages((prev) => [...prev, typingMessage])
        }

        // Create bot message first to get the ID
        const botMessageId = (Date.now() + 1).toString()

        // Check if response is binary audio
        const contentType = response.headers.get("content-type") || ""
        let audioPlayed = false

        if (contentType.includes("audio/") || contentType.includes("application/octet-stream")) {
          // Remove typing indicator if it exists
          setMessages((prev) => prev.filter((msg) => msg.id !== "typing"))

          // Add bot response first
          const botMessage: Message = {
            id: botMessageId,
            type: "bot",
            content: "🎵 Audio response",
            timestamp: new Date().toLocaleTimeString(),
            inputType: isVoiceInput ? "voice" : "text",
            hasAudioResponse: true,
          }

          setMessages((prev) => [...prev, botMessage])

          // Binary audio response - pass the message ID to store the audio
          audioPlayed = await handleN8nAudioResponse(response, botMessageId)
        } else {
          // JSON response
          const responseText = await response.text()
          let data

          try {
            data = JSON.parse(responseText)
          } catch (parseError) {
            data = { response: responseText, text: responseText }
          }

          const cleanResponse = extractCleanResponse(data)

          // Remove typing indicator
          setMessages((prev) => prev.filter((msg) => msg.id !== "typing"))

          // Add bot response
          const botMessage: Message = {
            id: botMessageId,
            type: "bot",
            content: cleanResponse,
            timestamp: new Date().toLocaleTimeString(),
            inputType: isVoiceInput ? "voice" : "text",
          }

          setMessages((prev) => [...prev, botMessage])

          // Try to play audio if available
          if (
            data.audio_base64 &&
            typeof data.audio_base64 === "string" &&
            data.audio_base64.startsWith("data:audio")
          ) {
            // Update the message to indicate it has audio response
            setMessages((prev) =>
              prev.map((msg) => (msg.id === botMessageId ? { ...msg, hasAudioResponse: true } : msg)),
            )
            audioPlayed = await playBase64Audio(data.audio_base64, botMessageId)
          }
        }

        if (isVoiceInput && hasVoiceCapability && !audioPlayed) {
          setTimeout(() => setCallState("ready"), 2000)
        }

        // Clear selected image after sending
        if (isImageInput) {
          clearSelectedImage()
        }

        setDebugInfo(`Input: ${inputType}, Audio played: ${audioPlayed}`)
      } catch (error) {
        console.error("Webhook error:", error)

        if (isVoiceInput && hasVoiceCapability) {
          setCallState("ready")
        } else {
          setMessages((prev) => prev.filter((msg) => msg.id !== "typing"))
        }

        const errorMessage: Message = {
          id: Date.now().toString(),
          type: "bot",
          content: `Connection error: ${error.message}`,
          timestamp: new Date().toLocaleTimeString(),
          inputType,
        }

        setMessages((prev) => [...prev, errorMessage])

        toast({
          title: "Connection Failed",
          description: error.message,
          variant: "destructive",
        })
      } finally {
        if (!isVoiceInput) {
          setIsTextLoading(false)
        }
      }
    },
    [client.webhookUrl, client.id, toast, hasVoiceCapability],
  )

  // Start recording function (only for multimodal bots)
  const startRecording = useCallback(() => {
    if (!hasVoiceCapability || !mediaRecorderRef.current || isRecordingRef.current || callState !== "ready") {
      return
    }

    try {
      recordingChunksRef.current = []
      recordingStartTimeRef.current = Date.now()
      isRecordingRef.current = true
      setCallState("recording")
      setIsRecording(true)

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
          sendToWebhook("[Voice input]", "voice", audioBlob)
        } else {
          console.log("⚠️ Recording too short or no data, returning to ready")
          setCallState("ready")
        }
        isRecordingRef.current = false
        setIsRecording(false)
        stopRecordingTimer()
      }

      mediaRecorderRef.current.onerror = (event) => {
        console.error("❌ MediaRecorder error:", event)
        isRecordingRef.current = false
        setIsRecording(false)
        setCallState("ready")
        stopRecordingTimer()
      }

      mediaRecorderRef.current.start(100) // Collect data every 100ms
      startRecordingTimer()

      console.log("✅ Push-to-talk recording started")
    } catch (error) {
      console.error("❌ Error starting recording:", error)
      isRecordingRef.current = false
      setIsRecording(false)
      setCallState("ready")
      stopRecordingTimer()
    }
  }, [startRecordingTimer, stopRecordingTimer, callState, sendToWebhook, hasVoiceCapability])

  // Stop recording function
  const stopRecording = useCallback(() => {
    if (hasVoiceCapability && mediaRecorderRef.current && isRecordingRef.current) {
      try {
        mediaRecorderRef.current.stop()
        console.log("⏹️ Recording stopped by user release")
      } catch (error) {
        console.error("❌ Error stopping recording:", error)
        isRecordingRef.current = false
        setIsRecording(false)
        setCallState("ready")
        stopRecordingTimer()
      }
    }
  }, [stopRecordingTimer, hasVoiceCapability])

  const startCall = async () => {
    if (!hasVoiceCapability) return

    try {
      setCallState("connecting")
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })

      if (audioContextRef.current) {
        const source = audioContextRef.current.createMediaStreamSource(stream)
        analyserRef.current = audioContextRef.current.createAnalyser()
        source.connect(analyserRef.current)
        monitorAudioLevel()
      }

      mediaRecorderRef.current = new MediaRecorder(stream)
      setCallState("ready")

      // Start audio level monitoring for visual feedback
      monitoringRef.current = true
      requestAnimationFrame(monitorAudioLevel)

      toast({
        title: "Voice Mode Activated",
        description: "Hold the record button to speak, release to send!",
      })
    } catch (error) {
      console.error("Error starting call:", error)
      toast({
        title: "Error",
        description: "Could not access microphone. You can still use text and image chat.",
        variant: "destructive",
      })
      setCallState("idle")
    }
  }

  const endCall = () => {
    if (!hasVoiceCapability) return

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

    setCallState("ended")
    setTimeout(() => setCallState("idle"), 2000)

    toast({
      title: "Voice Mode Deactivated",
      description: "You can still continue using text and image chat.",
    })
  }

  const toggleMute = () => {
    if (!hasVoiceCapability) return

    setIsMuted(!isMuted)
    if (mediaRecorderRef.current?.stream) {
      mediaRecorderRef.current.stream.getAudioTracks().forEach((track) => {
        track.enabled = isMuted
      })
    }
  }

  const toggleHold = () => {
    if (!hasVoiceCapability) return

    setIsOnHold(!isOnHold)
    if (isOnHold) {
      setCallState("ready")
    } else {
      setCallState("idle")
    }
  }

  const monitorAudioLevel = () => {
    if (!hasVoiceCapability || !analyserRef.current || !monitoringRef.current) return

    const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount)

    const updateLevel = () => {
      if (analyserRef.current && (callState === "ready" || callState === "recording")) {
        analyserRef.current.getByteFrequencyData(dataArray)
        const average = dataArray.reduce((a, b) => a + b) / dataArray.length
        setAudioLevel(average / 255)
        requestAnimationFrame(updateLevel)
      }
    }

    updateLevel()
  }

  const sendTextMessage = async (content: string) => {
    if (!content.trim() || isTextLoading) return
    setInputValue("")
    await sendToWebhook(content.trim(), "text")
  }

  const sendImageMessage = async () => {
    if (!selectedImage || isTextLoading) return
    const caption = inputValue.trim() || "Image uploaded"
    setInputValue("")
    await sendToWebhook(caption, "image", undefined, selectedImage)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (selectedImage) {
      sendImageMessage()
    } else {
      sendTextMessage(inputValue)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      if (selectedImage) {
        sendImageMessage()
      } else {
        sendTextMessage(inputValue)
      }
    }
  }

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

  const getStateText = () => {
    switch (callState) {
      case "idle":
        return "Voice Inactive"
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
        return "Voice Ended"
      default:
        return "Unknown"
    }
  }

  // Handle mouse/touch events for push-to-talk
  const handleRecordStart = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault()
    if (hasVoiceCapability && callState === "ready") {
      startRecording()
    }
  }

  const handleRecordEnd = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault()
    if (hasVoiceCapability && callState === "recording") {
      stopRecording()
    }
  }

  // Format duration for display
  const formatDuration = (duration: number): string => {
    const minutes = Math.floor(duration / 60)
    const seconds = Math.floor(duration % 60)
    return `${minutes}:${seconds.toString().padStart(2, "0")}`
  }

  useEffect(() => {
    return () => {
      if (audioContextRef.current) {
        audioContextRef.current.close()
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop()
      }
      if (mediaRecorderRef.current?.stream) {
        mediaRecorderRef.current.stream.getTracks().forEach((track) => track.stop())
      }
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current)
      }
      // Clean up message audio refs
      messageAudioRefs.current.forEach((audio, id) => {
        audio.pause()
        if (audio.src) {
          URL.revokeObjectURL(audio.src)
        }
      })
      messageAudioRefs.current.clear()
      // Clean up image preview
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview)
      }
    }
  }, [imagePreview])

  return (
    <div className="max-w-6xl mx-auto">
      <div className={`grid grid-cols-1 ${hasVoiceCapability ? "lg:grid-cols-4" : "lg:grid-cols-1"} gap-6`}>
        {/* Voice Controls - Only show for multimodal bots */}
        {hasVoiceCapability && (
          <Card className="lg:col-span-1">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Phone className="w-5 h-5" />
                Voice
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Status Display */}
              <div className="text-center">
                <Badge
                  className="text-white px-2 py-1 text-xs"
                  style={{ backgroundColor: getStateColor(), borderRadius: branding.borderRadius }}
                >
                  {getStateText()}
                </Badge>
              </div>

              {/* Compact Microphone */}
              <div className="flex justify-center">
                <div className="relative">
                  {callState === "ready" && (
                    <>
                      <div
                        className="absolute inset-0 rounded-full animate-ping opacity-20"
                        style={{
                          backgroundColor: branding.primaryColor,
                          transform: `scale(${1 + audioLevel * 0.3})`,
                          animation: "ping 1s cubic-bezier(0, 0, 0.2, 1) infinite",
                        }}
                      />
                      <div
                        className="absolute inset-0 rounded-full animate-pulse opacity-30"
                        style={{
                          backgroundColor: branding.primaryColor,
                          animation: "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
                        }}
                      />
                    </>
                  )}

                  {callState === "recording" && (
                    <>
                      <div
                        className="absolute inset-0 rounded-full animate-ping opacity-20"
                        style={{
                          backgroundColor: branding.primaryColor,
                          transform: `scale(${1 + audioLevel * 0.3})`,
                          animation: "ping 0.8s cubic-bezier(0, 0, 0.2, 1) infinite",
                        }}
                      />
                      <div
                        className="absolute inset-0 rounded-full animate-pulse opacity-30"
                        style={{
                          backgroundColor: "#ef4444",
                          animation: "pulse 1s cubic-bezier(0.4, 0, 0.6, 1) infinite",
                        }}
                      />
                    </>
                  )}

                  {callState === "thinking" && (
                    <div
                      className="absolute inset-0 rounded-full border-2 border-t-transparent animate-spin"
                      style={{
                        borderColor: "#f59e0b",
                        animation: "spin 1s linear infinite",
                      }}
                    />
                  )}

                  {callState === "speaking" && (
                    <div className="absolute inset-0">
                      {[...Array(3)].map((_, i) => (
                        <div
                          key={i}
                          className="absolute inset-0 rounded-full animate-pulse opacity-20"
                          style={{
                            backgroundColor: branding.secondaryColor,
                            animationDelay: `${i * 0.3}s`,
                            transform: `scale(${1 + i * 0.15})`,
                            animation: `pulse ${1 + i * 0.2}s cubic-bezier(0.4, 0, 0.6, 1) infinite`,
                          }}
                        />
                      ))}
                    </div>
                  )}

                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center transition-all duration-500 transform hover:scale-110 hover:shadow-lg active:scale-95"
                    style={{
                      backgroundColor: getStateColor(),
                      boxShadow: callState === "ready" ? `0 0 20px ${branding.primaryColor}40` : "none",
                    }}
                  >
                    {callState === "speaking" ? (
                      <Volume2 className="w-6 h-6 text-white animate-pulse" />
                    ) : (
                      <Mic className="w-6 h-6 text-white" />
                    )}
                  </div>
                </div>
              </div>

              {/* Compact Audio Visualizer */}
              {(callState === "ready" || callState === "recording") && (
                <div className="flex justify-center items-end space-x-1 h-8">
                  {[...Array(10)].map((_, i) => (
                    <div
                      key={i}
                      className="w-1 rounded-t transition-all duration-100"
                      style={{
                        backgroundColor: branding.primaryColor,
                        height: `${Math.max(2, audioLevel * 25 + Math.random() * 10)}px`,
                      }}
                    />
                  ))}
                </div>
              )}

              {/* Voice Controls */}
              <div className="space-y-2">
                {callState === "idle" ? (
                  <Button
                    onClick={startCall}
                    className="w-full text-white text-sm py-2 transform transition-all duration-300 hover:scale-105 hover:shadow-lg active:scale-95"
                    style={{
                      backgroundColor: branding.primaryColor,
                      borderRadius: branding.borderRadius,
                      fontFamily: branding.fontFamily,
                    }}
                  >
                    <Phone className="w-3 h-3 mr-1 animate-pulse" />
                    Start Voice
                  </Button>
                ) : (
                  <>
                    <div className="flex gap-1">
                      <Button
                        onClick={toggleMute}
                        variant={isMuted ? "destructive" : "outline"}
                        size="sm"
                        className="flex-1 text-xs transform transition-all duration-200 hover:scale-105 active:scale-95"
                        style={{ borderRadius: branding.borderRadius }}
                      >
                        {isMuted ? <MicOff className="w-3 h-3 animate-bounce" /> : <Mic className="w-3 h-3" />}
                      </Button>
                      <Button
                        onClick={toggleHold}
                        variant={isOnHold ? "secondary" : "outline"}
                        size="sm"
                        className="flex-1 text-xs transform transition-all duration-200 hover:scale-105 active:scale-95"
                        style={{ borderRadius: branding.borderRadius }}
                      >
                        {isOnHold ? <Play className="w-3 h-3 animate-pulse" /> : <Pause className="w-3 h-3" />}
                      </Button>
                    </div>

                    {callState === "ready" && !isRecording && (
                      <Button
                        onMouseDown={handleRecordStart}
                        onMouseUp={handleRecordEnd}
                        onMouseLeave={handleRecordEnd}
                        onTouchStart={handleRecordStart}
                        onTouchEnd={handleRecordEnd}
                        className="w-full text-white text-sm py-2 transform transition-all duration-300 hover:scale-105 hover:shadow-lg active:scale-95 animate-pulse select-none"
                        style={{
                          backgroundColor: branding.secondaryColor,
                          borderRadius: branding.borderRadius,
                          userSelect: "none",
                        }}
                      >
                        <Mic className="w-3 h-3 mr-1 animate-bounce" />
                        Hold to Record
                      </Button>
                    )}

                    {isRecording && (
                      <Button
                        onMouseUp={handleRecordEnd}
                        onMouseLeave={handleRecordEnd}
                        onTouchEnd={handleRecordEnd}
                        className="w-full bg-red-600 hover:bg-red-700 text-white text-sm py-2 transform transition-all duration-300 hover:scale-105 active:scale-95 select-none"
                        style={{ borderRadius: branding.borderRadius, userSelect: "none" }}
                      >
                        <MicOff className="w-3 h-3 mr-1 animate-spin" />
                        <span className="animate-pulse">Release to Send</span>
                      </Button>
                    )}

                    <Button
                      onClick={endCall}
                      variant="destructive"
                      size="sm"
                      className="w-full text-xs transform transition-all duration-200 hover:scale-105 active:scale-95"
                      style={{ borderRadius: branding.borderRadius }}
                    >
                      <PhoneOff className="w-3 h-3 mr-1" />
                      End Voice
                    </Button>
                  </>
                )}
              </div>

              {callState === "ready" && (
                <p className="text-xs text-gray-500 text-center" style={{ fontFamily: branding.fontFamily }}>
                  Hold button to record
                </p>
              )}
              {callState === "recording" && (
                <p
                  className="text-xs text-red-600 text-center animate-pulse"
                  style={{ fontFamily: branding.fontFamily }}
                >
                  Recording {recordingDuration.toFixed(1)}s - Release to send
                </p>
              )}
              <div className="text-xs text-gray-500 text-center" style={{ fontFamily: branding.fontFamily }}>
                {client.type === "multimodal" ? "Voice + Text + Image" : "Text + Image"}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Chat Interface */}
        <Card
          className={hasVoiceCapability ? "lg:col-span-3" : "lg:col-span-1"}
          style={{ fontFamily: branding.fontFamily }}
        >
          <CardHeader className="pb-3" style={{ backgroundColor: branding.backgroundColor }}>
            <CardTitle className="flex items-center gap-2" style={{ color: branding.textColor }}>
              <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse" />
              {branding.logo && (
                <img src={branding.logo || "/placeholder.svg"} alt="Bot logo" className="w-5 h-5 object-contain" />
              )}
              {client.name}
              <Badge variant="outline" className="ml-auto text-xs">
                {client.type === "multimodal" ? "Voice + Chat + Image" : "Chat + Image"}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col h-[500px]" style={{ backgroundColor: branding.backgroundColor }}>
            {/* Messages Area */}
            <div
              className="flex-1 overflow-y-auto space-y-3 mb-4 p-3 rounded-lg"
              style={{
                backgroundColor: branding.backgroundColor === "#ffffff" ? "#f9fafb" : branding.backgroundColor,
                borderRadius: branding.borderRadius,
              }}
            >
              {messages.map((message, index) => (
                <div
                  key={message.id}
                  className={`flex ${message.type === "user" ? "justify-end" : "justify-start"} animate-in slide-in-from-bottom-2 duration-500`}
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  <div
                    className={`max-w-xs lg:max-w-md px-3 py-2 transform transition-all duration-300 hover:scale-105 ${
                      message.type === "user" ? "hover:shadow-lg" : "hover:shadow-md"
                    }`}
                    style={{
                      backgroundColor: message.type === "user" ? branding.userMessageColor : branding.botMessageColor,
                      color: message.type === "user" ? "#ffffff" : branding.textColor,
                      borderRadius: branding.borderRadius,
                      fontFamily: branding.fontFamily,
                      border: message.type === "bot" ? "1px solid #e5e7eb" : "none",
                    }}
                  >
                    {message.isTyping ? (
                      <div className="flex items-center space-x-2">
                        <div className="flex space-x-1">
                          <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" />
                          <div
                            className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"
                            style={{ animationDelay: "0.1s" }}
                          />
                          <div
                            className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"
                            style={{ animationDelay: "0.2s" }}
                          />
                        </div>
                        <span className="text-xs text-gray-500">Typing...</span>
                      </div>
                    ) : (
                      <>
                        {/* Image display */}
                        {message.inputType === "image" && message.imageUrl && (
                          <div className="mb-2">
                            <img
                              src={message.imageUrl || "/placeholder.svg"}
                              alt="Uploaded image"
                              className="max-w-full h-auto rounded-lg max-h-48 object-cover"
                              style={{ borderRadius: branding.borderRadius }}
                            />
                          </div>
                        )}

                        <div className="flex items-center gap-2 mb-1">
                          <p className="text-sm whitespace-pre-wrap flex-1">{message.content}</p>
                          {message.inputType === "voice" && <Mic className="w-3 h-3 opacity-50" />}
                          {message.inputType === "image" && <ImageIcon className="w-3 h-3 opacity-50" />}
                          {message.type === "bot" && message.hasAudioResponse && (
                            <Volume2 className="w-3 h-3 opacity-50" />
                          )}
                        </div>

                        {/* Voice message playback controls for user messages */}
                        {message.inputType === "voice" && message.audioBlob && (
                          <div
                            className="flex items-center gap-2 mt-2 pt-2 border-t border-opacity-20"
                            style={{ borderColor: message.type === "user" ? "#ffffff" : branding.textColor }}
                          >
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => toggleVoiceMessagePlayback(message.id, message.audioBlob!)}
                              className="h-6 px-2 text-xs hover:bg-opacity-20"
                              style={{
                                color: message.type === "user" ? "#ffffff" : branding.textColor,
                                backgroundColor: message.isPlaying ? "rgba(255,255,255,0.2)" : "transparent",
                              }}
                            >
                              {message.isPlaying ? (
                                <Pause className="w-3 h-3 mr-1" />
                              ) : (
                                <Play className="w-3 h-3 mr-1" />
                              )}
                              {message.isPlaying ? "Pause" : "Play"}
                            </Button>
                            {message.duration && (
                              <span
                                className="text-xs opacity-70"
                                style={{ color: message.type === "user" ? "#ffffff" : branding.textColor }}
                              >
                                {formatDuration(message.duration)}
                              </span>
                            )}
                            {message.isPlaying && (
                              <div className="flex items-center gap-1">
                                {[...Array(3)].map((_, i) => (
                                  <div
                                    key={i}
                                    className="w-1 h-3 rounded-full animate-pulse"
                                    style={{
                                      backgroundColor: message.type === "user" ? "#ffffff" : branding.primaryColor,
                                      animationDelay: `${i * 0.2}s`,
                                    }}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Bot audio response playback controls */}
                        {message.type === "bot" && message.hasAudioResponse && message.audioBlob && (
                          <div
                            className="flex items-center gap-2 mt-2 pt-2 border-t border-opacity-20"
                            style={{ borderColor: branding.textColor }}
                          >
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => toggleVoiceMessagePlayback(message.id, message.audioBlob!)}
                              className="h-6 px-2 text-xs hover:bg-opacity-20"
                              style={{
                                color: branding.textColor,
                                backgroundColor: message.isPlaying ? "rgba(59, 130, 246, 0.1)" : "transparent",
                              }}
                            >
                              {message.isPlaying ? (
                                <Pause className="w-3 h-3 mr-1" />
                              ) : (
                                <Volume2 className="w-3 h-3 mr-1" />
                              )}
                              {message.isPlaying ? "Pause" : "Replay"}
                            </Button>
                            {message.duration && (
                              <span className="text-xs opacity-70" style={{ color: branding.textColor }}>
                                {formatDuration(message.duration)}
                              </span>
                            )}
                            {message.isPlaying && (
                              <div className="flex items-center gap-1">
                                {[...Array(3)].map((_, i) => (
                                  <div
                                    key={i}
                                    className="w-1 h-3 rounded-full animate-pulse"
                                    style={{
                                      backgroundColor: branding.primaryColor,
                                      animationDelay: `${i * 0.2}s`,
                                    }}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {message.timestamp && (
                          <p
                            className="text-xs mt-1 opacity-70"
                            style={{
                              color: message.type === "user" ? "#ffffff" : branding.textColor,
                            }}
                          >
                            {message.timestamp}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Image Preview */}
            {imagePreview && (
              <div className="mb-4 p-3 bg-gray-50 rounded-lg" style={{ borderRadius: branding.borderRadius }}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700">Selected Image:</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={clearSelectedImage}
                    className="h-6 w-6 p-0 hover:bg-gray-200"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                <img
                  src={imagePreview || "/placeholder.svg"}
                  alt="Preview"
                  className="max-w-full h-auto rounded-lg max-h-32 object-cover"
                  style={{ borderRadius: branding.borderRadius }}
                />
              </div>
            )}

            {/* Input Area */}
            <form onSubmit={handleSubmit} className="flex items-end space-x-2">
              <div className="flex-1">
                <Input
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder={selectedImage ? "Add a caption (optional)..." : "Type, speak, or upload an image..."}
                  disabled={isTextLoading}
                  className="resize-none transform transition-all duration-300 focus:scale-105 focus:shadow-lg"
                  style={{
                    borderRadius: branding.borderRadius,
                    fontFamily: branding.fontFamily,
                  }}
                />
              </div>

              {/* Image Upload Button */}
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => fileInputRef.current?.click()}
                disabled={isTextLoading}
                className="transform transition-all duration-300 hover:scale-110 active:scale-95"
                style={{ borderRadius: branding.borderRadius }}
              >
                <Upload className="w-4 h-4" />
              </Button>

              <Button
                type="submit"
                disabled={(!inputValue.trim() && !selectedImage) || isTextLoading}
                size="icon"
                className="transform transition-all duration-300 hover:scale-110 hover:shadow-lg active:scale-95 disabled:hover:scale-100"
                style={{
                  backgroundColor: branding.primaryColor,
                  borderRadius: branding.borderRadius,
                }}
              >
                {isTextLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : selectedImage ? (
                  <ImageIcon className="w-4 h-4" />
                ) : (
                  <Send className="w-4 h-4 transform transition-transform duration-200 group-hover:translate-x-1" />
                )}
              </Button>
            </form>

            {/* Hidden file input */}
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageSelect} className="hidden" />

            {/* Quick Actions */}
            <div className="flex flex-wrap gap-2 mt-2">
              {["How can you help me?", "What services do you offer?", "I need support"].map((suggestion, index) => (
                <Button
                  key={suggestion}
                  variant="outline"
                  size="sm"
                  onClick={() => sendTextMessage(suggestion)}
                  disabled={isTextLoading}
                  className="text-xs transform transition-all duration-300 hover:scale-105 hover:shadow-md active:scale-95 animate-in fade-in-0 slide-in-from-bottom-1"
                  style={{
                    borderRadius: branding.borderRadius,
                    fontFamily: branding.fontFamily,
                    animationDelay: `${index * 100}ms`,
                  }}
                >
                  {suggestion}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
