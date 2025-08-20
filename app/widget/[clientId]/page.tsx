"use client"

import { useState, useEffect } from "react"
import { useParams, useSearchParams } from "next/navigation"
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

export default function WidgetPage() {
  const params = useParams()
  const searchParams = useSearchParams()
  const [client, setClient] = useState<Client | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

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

      console.log("🔍 Loading widget data for ID:", clientId)

      // First priority: Try to get bot data from URL parameters
      const urlBotData = searchParams?.get("data")
      if (urlBotData) {
        try {
          const decodedData = JSON.parse(atob(urlBotData))
          console.log("📦 Decoded widget data from URL:", decodedData)

          // Expand compressed data if needed
          const expandedClient = expandCompressedData(decodedData)
          console.log("✅ Expanded widget client data:", expandedClient)

          // Validate the expanded data
          if (expandedClient && expandedClient.id && expandedClient.name && expandedClient.webhookUrl) {
            setClient(expandedClient)
            setLoading(false)
            return
          } else {
            console.error("❌ Invalid widget data structure:", expandedClient)
            setError("Invalid bot data in URL")
          }
        } catch (decodeError) {
          console.error("❌ Error decoding URL widget data:", decodeError)
          setError("Invalid bot data format in URL")
        }
      }

      // Second priority: Try to load from shared localStorage
      try {
        const sharedStorageKey = `shared-bot-${clientId}`
        const sharedData = localStorage.getItem(sharedStorageKey)
        if (sharedData) {
          const sharedClient = JSON.parse(sharedData)
          console.log("📱 Loaded widget from shared localStorage:", sharedClient)
          setClient(sharedClient)
          setLoading(false)
          return
        }
      } catch (sharedError) {
        console.error("❌ Error loading widget from shared storage:", sharedError)
      }

      // Third priority: Try to load from regular localStorage
      try {
        const savedClients = localStorage.getItem("voicebot-clients")
        if (savedClients) {
          const clients: Client[] = JSON.parse(savedClients)
          const foundClient = clients.find((c) => c.id === clientId)
          if (foundClient) {
            console.log("💾 Loaded widget from regular localStorage:", foundClient)
            setClient(foundClient)
            setLoading(false)
            return
          }
        }
      } catch (storageError) {
        console.error("❌ Error loading widget from regular localStorage:", storageError)
      }

      // If we get here, no client was found
      console.error("❌ Widget bot not found anywhere")
      setError("Bot not found")
      setLoading(false)
    } catch (generalError) {
      console.error("❌ General error in WidgetPage:", generalError)
      setError("An unexpected error occurred")
      setLoading(false)
    }
  }, [params, searchParams])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 text-sm">Loading widget...</p>
        </div>
      </div>
    )
  }

  if (error || !client) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white p-4">
        <div className="text-center max-w-md">
          <div className="text-red-600 text-lg font-semibold mb-2">Widget Not Available</div>
          <p className="text-gray-600 text-sm mb-4">
            {error === "Bot not found"
              ? "The widget you're looking for doesn't exist or the link is invalid."
              : error || "Unable to load the widget."}
          </p>
          <p className="text-xs text-gray-500">Make sure you're using the complete widget URL with all parameters.</p>
        </div>
      </div>
    )
  }

  if (!client.isActive) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white p-4">
        <div className="text-center max-w-md">
          <div className="text-yellow-600 text-lg font-semibold mb-2">Widget Inactive</div>
          <p className="text-gray-600 text-sm mb-4">This widget is currently inactive and cannot be used.</p>
          <p className="text-xs text-gray-500">Please contact the bot owner to activate it.</p>
        </div>
      </div>
    )
  }

  // Apply custom branding styles if available
  const customStyles = client.branding?.customCSS
    ? {
        __html: client.branding.customCSS,
      }
    : null

  return (
    <div
      className="min-h-screen"
      style={{
        backgroundColor: client.branding?.backgroundColor || "#ffffff",
        fontFamily: client.branding?.fontFamily || "Inter, sans-serif",
      }}
    >
      {/* Inject custom CSS if available */}
      {customStyles && <style dangerouslySetInnerHTML={customStyles} />}

      <div className="container mx-auto p-2">
        {/* Widget Interface */}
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
    </div>
  )
}
