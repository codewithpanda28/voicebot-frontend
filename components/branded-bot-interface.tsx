"use client"

import { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import VoicebotInterface from "@/components/voicebot-interface"
import ChatbotInterface from "@/components/chatbot-interface"
import HybridBotInterface from "@/components/hybrid-bot-interface"
import MultimodalBotInterface from "@/components/multimodal-bot-interface"

interface Client {
  id: string
  name: string
  useCase: string
  webhookUrl: string
  isActive: boolean
  type: "voice" | "chat" | "hybrid" | "multimodal" | "chat-image"
  branding?: {
    logo?: string
    primaryColor: string
    secondaryColor: string
    backgroundColor: string
    textColor: string
    botMessageColor: string
    userMessageColor: string
    borderRadius: string
    fontFamily: string
    customCSS?: string
    welcomeMessage?: string
  }
}

interface BrandedBotInterfaceProps {
  client: Client
}

export default function BrandedBotInterface({ client }: BrandedBotInterfaceProps) {
  const [isFullscreen, setIsFullscreen] = useState(false)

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

  const getBotTypeLabel = (type: string) => {
    switch (type) {
      case "voice":
        return "Voice Bot"
      case "chat":
        return "Chat Bot"
      case "hybrid":
        return "Voice + Chat Bot"
      case "multimodal":
        return "Voice + Chat + Image Bot"
      case "chat-image":
        return "Chat + Image Bot"
      default:
        return "Bot"
    }
  }

  const getWelcomeMessage = () => {
    if (client.branding?.welcomeMessage) {
      return client.branding.welcomeMessage
    }

    switch (client.type) {
      case "voice":
        return `Welcome! I'm ${client.name}, your voice assistant. Click the microphone to start talking.`
      case "chat":
        return `Hello! I'm ${client.name}, your chat assistant. Type your message below to get started.`
      case "hybrid":
        return `Hi there! I'm ${client.name}. You can talk to me using voice or type your messages - whatever works best for you!`
      case "multimodal":
        return `Welcome! I'm ${client.name}. You can talk to me, type messages, or even send images. I'm here to help in any way you prefer!`
      case "chat-image":
        return `Hello! I'm ${client.name}. You can chat with me using text or send images. I'm ready to assist you!`
      default:
        return `Welcome! I'm ${client.name}. How can I help you today?`
    }
  }

  // Apply custom CSS if available
  const customStyles = client.branding?.customCSS
    ? {
        __html: client.branding.customCSS,
      }
    : null

  return (
    <div
      className={`${isFullscreen ? "fixed inset-0 z-50" : ""} transition-all duration-300`}
      style={{
        backgroundColor: branding.backgroundColor,
        fontFamily: branding.fontFamily,
      }}
    >
      {/* Inject custom CSS if available */}
      {customStyles && <style dangerouslySetInnerHTML={customStyles} />}

      <div className={`${isFullscreen ? "h-full" : ""} p-4`}>
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            {client.branding?.logo && (
              <img
                src={client.branding.logo || "/placeholder.svg"}
                alt={`${client.name} logo`}
                className="w-10 h-10 object-contain rounded-full"
                style={{ borderRadius: branding.borderRadius }}
              />
            )}
            <div>
              <h1
                className="text-2xl font-bold"
                style={{
                  color: branding.textColor,
                  fontFamily: branding.fontFamily,
                }}
              >
                {client.name}
              </h1>
              <div className="flex items-center gap-2 mt-1">
                <Badge
                  style={{
                    backgroundColor: branding.primaryColor,
                    color: "#ffffff",
                    borderRadius: branding.borderRadius,
                  }}
                >
                  {getBotTypeLabel(client.type)}
                </Badge>
                <Badge
                  variant="outline"
                  style={{
                    borderColor: client.isActive ? "#10b981" : "#ef4444",
                    color: client.isActive ? "#10b981" : "#ef4444",
                    borderRadius: branding.borderRadius,
                  }}
                >
                  {client.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>
            </div>
          </div>
        </div>

        {/* Welcome Message */}
        <Card
          className="mb-6"
          style={{
            backgroundColor: branding.botMessageColor,
            borderColor: branding.primaryColor,
            borderRadius: branding.borderRadius,
          }}
        >
          <CardContent className="p-4">
            <p
              className="text-sm leading-relaxed"
              style={{
                color: branding.textColor,
                fontFamily: branding.fontFamily,
              }}
            >
              {getWelcomeMessage()}
            </p>
          </CardContent>
        </Card>

        {/* Bot Interface */}
        <div className={isFullscreen ? "h-[calc(100vh-200px)]" : ""}>
          {client.type === "hybrid" ? (
            <HybridBotInterface client={client} />
          ) : client.type === "multimodal" || client.type === "chat-image" ? (
            <MultimodalBotInterface client={client} />
          ) : client.type === "voice" ? (
            <VoicebotInterface client={client} />
          ) : (
            <ChatbotInterface client={client} />
          )}
        </div>

        {/* Footer */}
        <div className="text-center mt-6">
          <p
            className="text-xs opacity-70"
            style={{
              color: branding.textColor,
              fontFamily: branding.fontFamily,
            }}
          >
            Powered by n8n Voicebot Platform
          </p>
          {client.type === "hybrid" && (
            <p
              className="text-xs opacity-60 mt-1"
              style={{
                color: branding.textColor,
                fontFamily: branding.fontFamily,
              }}
            >
              Switch between voice and text as needed
            </p>
          )}
          {client.type === "multimodal" && (
            <p
              className="text-xs opacity-60 mt-1"
              style={{
                color: branding.textColor,
                fontFamily: branding.fontFamily,
              }}
            >
              Voice, text, and image support for complete interaction
            </p>
          )}
          {client.type === "chat-image" && (
            <p
              className="text-xs opacity-60 mt-1"
              style={{
                color: branding.textColor,
                fontFamily: branding.fontFamily,
              }}
            >
              Text and image support for enhanced communication
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
