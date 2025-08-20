"use client"

import { useState, useEffect } from "react"
import { useParams, useSearchParams } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
  createdAt?: string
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

export default function DirectBotPage() {
  const params = useParams()
  const searchParams = useSearchParams()
  const [client, setClient] = useState<Client | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [interfaceMode, setInterfaceMode] = useState<"voice" | "chat">("voice")

  // Expand compressed data back to full format
  const expandCompressedData = (compressed: any): Client => {
    return {
      id: compressed.i || compressed.id,
      name: compressed.n || compressed.name,
      useCase: compressed.u || compressed.useCase,
      webhookUrl: compressed.w || compressed.webhookUrl,
      isActive: compressed.a !== undefined ? compressed.a : compressed.isActive,
      type: compressed.t || compressed.type,
      createdAt: compressed.createdAt || new Date().toISOString(),
      branding:
        compressed.b || compressed.branding
          ? {
              primaryColor: compressed.b?.p || compressed.branding?.primaryColor || "#3b82f6",
              secondaryColor: compressed.b?.s || compressed.branding?.secondaryColor || "#1d4ed8",
              backgroundColor: compressed.b?.bg || compressed.branding?.backgroundColor || "#ffffff",
              textColor: compressed.b?.tc || compressed.branding?.textColor || "#1f2937",
              botMessageColor: compressed.b?.bmc || compressed.branding?.botMessageColor || "#f3f4f6",
              userMessageColor: compressed.b?.umc || compressed.branding?.userMessageColor || "#3b82f6",
              borderRadius: compressed.b?.br || compressed.branding?.borderRadius || "8px",
              fontFamily: compressed.b?.ff || compressed.branding?.fontFamily || "Inter, sans-serif",
              welcomeMessage: compressed.b?.wm || compressed.branding?.welcomeMessage,
              logo: compressed.branding?.logo, // Only available in uncompressed data
              customCSS: compressed.branding?.customCSS, // Only available in uncompressed data
            }
          : undefined,
    }
  }

  useEffect(() => {
    try {
      const clientId = params?.clientId as string

      if (!clientId) {
        setError("No client ID provided")
        setLoading(false)
        return
      }

      console.log("🔍 Loading bot data for ID:", clientId)

      // First priority: Try to get bot data from URL parameters
      const urlBotData = searchParams?.get("data")
      if (urlBotData) {
        try {
          const decodedData = JSON.parse(atob(urlBotData))
          console.log("📦 Decoded bot data from URL:", decodedData)

          // Expand compressed data if needed
          const expandedClient = expandCompressedData(decodedData)
          console.log("✅ Expanded client data:", expandedClient)

          // Validate the expanded data
          if (expandedClient && expandedClient.id && expandedClient.name && expandedClient.webhookUrl) {
            setClient(expandedClient)
            setLoading(false)
            return
          } else {
            console.error("❌ Invalid bot data structure:", expandedClient)
            setError("Invalid bot data in URL")
          }
        } catch (decodeError) {
          console.error("❌ Error decoding URL bot data:", decodeError)
          setError("Invalid bot data format in URL")
        }
      }

      // Second priority: Try to load from shared localStorage
      try {
        const sharedStorageKey = `shared-bot-${clientId}`
        const sharedData = localStorage.getItem(sharedStorageKey)
        if (sharedData) {
          const sharedClient = JSON.parse(sharedData)
          console.log("📱 Loaded from shared localStorage:", sharedClient)
          setClient(sharedClient)
          setLoading(false)
          return
        }
      } catch (sharedError) {
        console.error("❌ Error loading from shared storage:", sharedError)
      }

      // Third priority: Try to load from regular localStorage
      try {
        const savedClients = localStorage.getItem("voicebot-clients")
        if (savedClients) {
          const clients: Client[] = JSON.parse(savedClients)
          const foundClient = clients.find((c) => c.id === clientId)
          if (foundClient) {
            console.log("💾 Loaded from regular localStorage:", foundClient)
            setClient(foundClient)
            setLoading(false)
            return
          }
        }
      } catch (storageError) {
        console.error("❌ Error loading from regular localStorage:", storageError)
      }

      // If we get here, no client was found
      console.error("❌ Bot not found anywhere")
      setError("Bot not found")
      setLoading(false)
    } catch (generalError) {
      console.error("❌ General error in DirectBotPage:", generalError)
      setError("An unexpected error occurred")
      setLoading(false)
    }
  }, [params, searchParams])

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading bot...</p>
        </div>
      </div>
    )
  }

  if (error || !client) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-red-600">Bot Not Available</CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <p className="text-gray-600">
              {error === "Bot not found"
                ? "The bot you're looking for doesn't exist or the link is invalid."
                : error || "Unable to load the bot."}
            </p>
            <p className="text-sm text-gray-500">
              Make sure you're using the complete shared link with all parameters.
            </p>
            <div className="mt-4 p-3 bg-gray-50 rounded-lg text-left">
              <p className="text-xs text-gray-600 mb-2">Debug Info:</p>
              <p className="text-xs font-mono text-gray-500">Client ID: {params?.clientId || "Not provided"}</p>
              <p className="text-xs font-mono text-gray-500">
                Has URL Data: {searchParams?.get("data") ? "Yes" : "No"}
              </p>
              <p className="text-xs font-mono text-gray-500">
                Has Shared Data:{" "}
                {typeof window !== "undefined" && localStorage.getItem(`shared-bot-${params?.clientId}`) ? "Yes" : "No"}
              </p>
              <p className="text-xs font-mono text-gray-500">Error: {error || "Unknown"}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!client.isActive) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-yellow-600">Bot Inactive</CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <p className="text-gray-600">This bot is currently inactive and cannot be used.</p>
            <p className="text-sm text-gray-500">Please contact the bot owner to activate it.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto p-4">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              {client.branding?.logo && (
                <img
                  src={client.branding.logo || "/placeholder.svg"}
                  alt={`${client.name} logo`}
                  className="w-8 h-8 object-contain"
                />
              )}
              <h1 className="text-2xl font-bold text-gray-900">{client.name}</h1>
              <Badge
                variant={
                  client.type === "voice"
                    ? "default"
                    : client.type === "chat"
                      ? "secondary"
                      : client.type === "hybrid"
                        ? "outline"
                        : client.type === "multimodal"
                          ? "destructive"
                          : client.type === "chat-image"
                            ? "default"
                            : "outline"
                }
              >
                {client.type === "multimodal"
                  ? "Voice + Chat + Image"
                  : client.type === "chat-image"
                    ? "Chat + Image"
                    : client.type}
              </Badge>
            </div>
            <p className="text-gray-600">{client.useCase}</p>
          </div>
        </div>

        {/* Bot Interface */}
        {client.type === "hybrid" ? (
          <HybridBotInterface client={client} />
        ) : client.type === "multimodal" || client.type === "chat-image" ? (
          <MultimodalBotInterface client={client} />
        ) : client.type === "voice" ? (
          <VoicebotInterface client={client} />
        ) : (
          <ChatbotInterface client={client} />
        )}

        {/* Footer */}
        <div className="text-center mt-8 text-sm text-gray-500">
          <p>Powered by n8n Voicebot Platform</p>
          {client.type === "hybrid" && (
            <p className="mt-1">Use voice and text simultaneously for the best experience</p>
          )}
          {client.type === "multimodal" && (
            <p className="mt-1">Use voice, text, and images for the complete experience</p>
          )}
          {client.type === "chat-image" && (
            <p className="mt-1">Send text messages and images for enhanced communication</p>
          )}
        </div>
      </div>
    </div>
  )
}
