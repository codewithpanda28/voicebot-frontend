"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { Send, Mic, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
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
  isTyping?: boolean
}

export default function ChatbotInterface({ client }: { client: Client }) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      type: "bot",
      content: `Hello! I'm ${client.name}. How can I help you today?`,
      timestamp: new Date().toLocaleTimeString(),
    },
  ])
  const [inputValue, setInputValue] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isConnected, setIsConnected] = useState(true)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const { toast } = useToast()

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  // Function to extract clean response from various response formats
  const extractCleanResponse = (data: any): string => {
    console.log("Extracting response from:", data)

    // If data is a string, return it directly
    if (typeof data === "string") {
      return data
    }

    // If data is an array, try to extract from first element
    if (Array.isArray(data) && data.length > 0) {
      const firstItem = data[0]
      if (typeof firstItem === "string") {
        return firstItem
      }
      if (firstItem.output) {
        return firstItem.output
      }
      if (firstItem.response) {
        return firstItem.response
      }
      if (firstItem.text) {
        return firstItem.text
      }
      if (firstItem.message) {
        return firstItem.message
      }
    }

    // Try common response fields
    if (data.output) {
      return data.output
    }
    if (data.response) {
      return data.response
    }
    if (data.text) {
      return data.text
    }
    if (data.message) {
      return data.message
    }
    if (data.content) {
      return data.content
    }
    if (data.reply) {
      return data.reply
    }

    // If it's an object with nested structure, try to find text content
    if (typeof data === "object") {
      // Look for nested response structures
      const keys = Object.keys(data)
      for (const key of keys) {
        if (typeof data[key] === "string" && data[key].length > 0) {
          return data[key]
        }
        if (typeof data[key] === "object" && data[key].output) {
          return data[key].output
        }
        if (typeof data[key] === "object" && data[key].response) {
          return data[key].response
        }
      }
    }

    // Fallback: return stringified version but clean it up
    const fallback = JSON.stringify(data)
    if (fallback.length < 200) {
      return fallback
    }

    return "I received your message and processed it successfully."
  }

  const sendMessage = async (content: string) => {
    if (!content.trim() || isLoading) return

    const userMessage: Message = {
      id: Date.now().toString(),
      type: "user",
      content: content.trim(),
      timestamp: new Date().toLocaleTimeString(),
    }

    setMessages((prev) => [...prev, userMessage])
    setInputValue("")
    setIsLoading(true)

    // Add typing indicator
    const typingMessage: Message = {
      id: "typing",
      type: "bot",
      content: "",
      timestamp: "",
      isTyping: true,
    }
    setMessages((prev) => [...prev, typingMessage])

    try {
      const payload = {
        message: content,
        clientId: client.id,
        timestamp: new Date().toISOString(),
        action: "chat_input",
        type: "text",
      }

      console.log("Sending to n8n webhook:", client.webhookUrl)
      console.log("Payload:", payload)

      const response = await fetch(client.webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      })

      console.log("Response status:", response.status)
      console.log("Response headers:", Object.fromEntries(response.headers.entries()))

      // Remove typing indicator
      setMessages((prev) => prev.filter((msg) => msg.id !== "typing"))

      if (response.ok) {
        const responseText = await response.text()
        console.log("Raw response:", responseText)

        let data
        try {
          data = JSON.parse(responseText)
        } catch (e) {
          // If response is not JSON, treat as plain text
          data = responseText
        }

        console.log("Parsed response:", data)

        // Extract clean response using the new function
        const cleanResponse = extractCleanResponse(data)

        const botMessage: Message = {
          id: (Date.now() + 1).toString(),
          type: "bot",
          content: cleanResponse,
          timestamp: new Date().toLocaleTimeString(),
        }

        setMessages((prev) => [...prev, botMessage])

        // Handle audio response if provided (for hybrid bots)
        if (data && typeof data === "object") {
          if (data.audioUrl) {
            try {
              const audio = new Audio(data.audioUrl)
              await audio.play()
            } catch (audioError) {
              console.error("Error playing audio:", audioError)
            }
          } else if (data.audio && typeof data.audio === "string") {
            // Handle base64 audio
            try {
              const audioBlob = new Blob([Uint8Array.from(atob(data.audio), (c) => c.charCodeAt(0))], {
                type: "audio/wav",
              })
              const audioUrl = URL.createObjectURL(audioBlob)
              const audio = new Audio(audioUrl)
              await audio.play()
              URL.revokeObjectURL(audioUrl)
            } catch (audioError) {
              console.error("Error playing base64 audio:", audioError)
            }
          }
        }

        setIsConnected(true)
      } else {
        const errorText = await response.text()
        console.error("Webhook error response:", errorText)
        throw new Error(`HTTP ${response.status}: ${errorText}`)
      }
    } catch (error) {
      console.error("Webhook error:", error)
      setIsConnected(false)

      // Remove typing indicator
      setMessages((prev) => prev.filter((msg) => msg.id !== "typing"))

      // Add error message
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: "bot",
        content: `Connection error: ${error.message}. Please check the webhook URL and try again.`,
        timestamp: new Date().toLocaleTimeString(),
      }

      setMessages((prev) => [...prev, errorMessage])

      toast({
        title: "Webhook Connection Failed",
        description: `Could not reach n8n webhook: ${error.message}`,
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    sendMessage(inputValue)
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      sendMessage(inputValue)
    }
  }

  const clearChat = () => {
    setMessages([
      {
        id: "1",
        type: "bot",
        content: `Hello! I'm ${client.name}. How can I help you today?`,
        timestamp: new Date().toLocaleTimeString(),
      },
    ])
  }

  return (
    <div className="max-w-4xl mx-auto">
      <Card className="h-[600px] flex flex-col">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <CardTitle className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse" />
            Chat with {client.name}
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant={isConnected ? "default" : "destructive"}>
              {isConnected ? "Connected" : "Disconnected"}
            </Badge>
            <Button variant="outline" size="sm" onClick={clearChat}>
              Clear Chat
            </Button>
          </div>
        </CardHeader>

        <CardContent className="flex-1 flex flex-col">
          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto space-y-4 mb-4 p-4 bg-gray-50 rounded-lg">
            {messages.map((message, index) => (
              <div
                key={message.id}
                className={`flex ${message.type === "user" ? "justify-end" : "justify-start"} animate-in slide-in-from-bottom-2 duration-500`}
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <div
                  className={`max-w-xs lg:max-w-md px-4 py-3 rounded-lg transform transition-all duration-300 hover:scale-105 ${
                    message.type === "user"
                      ? "bg-blue-600 text-white hover:shadow-lg hover:bg-blue-700"
                      : "bg-white text-gray-900 border hover:shadow-md hover:border-gray-300"
                  }`}
                >
                  {message.isTyping ? (
                    <div className="flex items-center space-x-2">
                      <div className="flex space-x-1">
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
                        <div
                          className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                          style={{ animationDelay: "0.1s" }}
                        />
                        <div
                          className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                          style={{ animationDelay: "0.2s" }}
                        />
                      </div>
                      <span className="text-sm text-gray-500">Typing...</span>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                      {message.timestamp && (
                        <p className={`text-xs mt-1 ${message.type === "user" ? "text-blue-100" : "text-gray-500"}`}>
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

          {/* Input Area */}
          <form onSubmit={handleSubmit} className="flex items-end space-x-2">
            <div className="flex-1">
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Type your message..."
                disabled={isLoading}
                className="resize-none transform transition-all duration-300 focus:scale-105 focus:shadow-lg"
              />
            </div>

            {client.type === "hybrid" && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={isLoading}
                className="transform transition-all duration-200 hover:scale-110 active:scale-95 bg-transparent"
              >
                <Mic className="w-4 h-4" />
              </Button>
            )}

            <Button
              type="submit"
              disabled={!inputValue.trim() || isLoading}
              size="icon"
              className="transform transition-all duration-300 hover:scale-110 hover:shadow-lg active:scale-95 disabled:hover:scale-100"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4 transform transition-transform duration-200 group-hover:translate-x-1" />
              )}
            </Button>
          </form>

          {/* Quick Actions */}
          <div className="flex flex-wrap gap-2 mt-3">
            {["How can you help me?", "What services do you offer?", "I need support", "Tell me more"].map(
              (suggestion, index) => (
                <Button
                  key={suggestion}
                  variant="outline"
                  size="sm"
                  onClick={() => sendMessage(suggestion)}
                  disabled={isLoading}
                  className="text-xs transform transition-all duration-300 hover:scale-105 hover:shadow-md active:scale-95 animate-in fade-in-0 slide-in-from-bottom-1"
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  {suggestion}
                </Button>
              ),
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
