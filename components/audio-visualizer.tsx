"use client"

import { useEffect, useRef } from "react"

interface AudioVisualizerProps {
  audioStream?: MediaStream
  isActive: boolean
  className?: string
}

export default function AudioVisualizer({ audioStream, isActive, className = "" }: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationRef = useRef<number>()
  const audioContextRef = useRef<AudioContext>()
  const analyserRef = useRef<AnalyserNode>()

  useEffect(() => {
    if (!audioStream || !isActive) return

    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    // Set up audio context
    audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)()
    analyserRef.current = audioContextRef.current.createAnalyser()

    const source = audioContextRef.current.createMediaStreamSource(audioStream)
    source.connect(analyserRef.current)

    analyserRef.current.fftSize = 256
    const bufferLength = analyserRef.current.frequencyBinCount
    const dataArray = new Uint8Array(bufferLength)

    const draw = () => {
      if (!analyserRef.current || !ctx) return

      analyserRef.current.getByteFrequencyData(dataArray)

      ctx.fillStyle = "rgb(15, 23, 42)" // slate-900
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      const barWidth = (canvas.width / bufferLength) * 2.5
      let barHeight
      let x = 0

      for (let i = 0; i < bufferLength; i++) {
        barHeight = (dataArray[i] / 255) * canvas.height * 0.8

        const gradient = ctx.createLinearGradient(0, canvas.height - barHeight, 0, canvas.height)
        gradient.addColorStop(0, "#3b82f6") // blue-500
        gradient.addColorStop(1, "#1d4ed8") // blue-700

        ctx.fillStyle = gradient
        ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight)

        x += barWidth + 1
      }

      animationRef.current = requestAnimationFrame(draw)
    }

    draw()

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
      if (audioContextRef.current) {
        audioContextRef.current.close()
      }
    }
  }, [audioStream, isActive])

  return <canvas ref={canvasRef} width={300} height={100} className={`rounded-lg ${className}`} />
}
