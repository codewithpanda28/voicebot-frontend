"use client"

import { useState, useEffect } from "react"
import { Copy, ExternalLink, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"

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

interface BotSharingProps {
  client: Client
}

type TabType = "direct-link" | "embed" | "floating"

export default function BotSharing({ client }: BotSharingProps) {
  const [activeTab, setActiveTab] = useState<TabType>("direct-link")
  const [copiedItem, setCopiedItem] = useState<string | null>(null)
  const [widgetConfig, setWidgetConfig] = useState({
    width: "400",
    height: "600",
    theme: "light",
    position: "bottom-right",
  })
  const [urls, setUrls] = useState({ directLink: "", widgetUrl: "", error: null })
  const { toast } = useToast()

  const baseUrl = typeof window !== "undefined" ? window.location.origin : ""

  // Generate URLs when component mounts or client changes
  useEffect(() => {
    generateUrls()
  }, [client])

  // Create a compressed version of client data for URL encoding
  const createCompressedClientData = (client: Client) => {
    // Create a minimal version with essential data
    const compressedClient = {
      i: client.id, // id
      n: client.name, // name
      u: client.useCase, // useCase
      w: client.webhookUrl, // webhookUrl
      a: client.isActive, // isActive
      t: client.type, // type
      b: client.branding
        ? {
            p: client.branding.primaryColor, // primaryColor
            s: client.branding.secondaryColor, // secondaryColor
            bg: client.branding.backgroundColor, // backgroundColor
            tc: client.branding.textColor, // textColor
            bmc: client.branding.botMessageColor, // botMessageColor
            umc: client.branding.userMessageColor, // userMessageColor
            br: client.branding.borderRadius, // borderRadius
            ff: client.branding.fontFamily, // fontFamily
            wm: client.branding.welcomeMessage, // welcomeMessage
            // Skip logo and customCSS to save space
          }
        : undefined,
    }
    return compressedClient
  }

  // Store client data in localStorage (as backup)
  const storeClientData = (client: Client) => {
    try {
      const storageKey = `shared-bot-${client.id}`
      localStorage.setItem(storageKey, JSON.stringify(client))
      console.log("✅ Stored bot data in localStorage:", storageKey)
      return true
    } catch (error) {
      console.error("❌ Failed to store in localStorage:", error)
      return false
    }
  }

  // Generate URLs with data always included
  const generateUrls = () => {
    try {
      console.log("🔗 Generating URLs for client:", client.id)

      // Always store in localStorage as backup
      storeClientData(client)

      // Create compressed data for URL
      const compressedData = createCompressedClientData(client)
      const encodedData = btoa(JSON.stringify(compressedData))

      // Always include data in URL for reliability
      const directLink = `${baseUrl}/bot/${client.id}?data=${encodedData}`
      const widgetUrl = `${baseUrl}/widget/${client.id}?data=${encodedData}`

      console.log("✅ Generated URLs with embedded data")
      console.log("📊 URL length:", directLink.length, "characters")

      setUrls({ directLink, widgetUrl, error: null })
    } catch (error) {
      console.error("❌ Error generating URLs:", error)
      // Ultimate fallback with basic data only
      const basicData = {
        i: client.id,
        n: client.name,
        u: client.useCase,
        w: client.webhookUrl,
        a: client.isActive,
        t: client.type,
      }
      const encodedBasicData = btoa(JSON.stringify(basicData))
      const directLink = `${baseUrl}/bot/${client.id}?data=${encodedBasicData}`
      const widgetUrl = `${baseUrl}/widget/${client.id}?data=${encodedBasicData}`
      setUrls({
        directLink,
        widgetUrl,
        error: "Basic sharing only (branding not included due to size constraints)",
      })
    }
  }

  const copyToClipboard = async (text: string, item: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedItem(item)
      setTimeout(() => setCopiedItem(null), 2000)
      toast({
        title: "Copied!",
        description: "Content copied to clipboard",
      })
    } catch (error) {
      toast({
        title: "Copy failed",
        description: "Could not copy to clipboard",
        variant: "destructive",
      })
    }
  }

  const testDirectLink = () => {
    // Test the direct link by opening it in a new tab
    window.open(urls.directLink, "_blank")
  }

  const getEmbedCode = () => {
    return `<iframe 
  src="${urls.widgetUrl}" 
  width="${widgetConfig.width}" 
  height="${widgetConfig.height}"
  frameborder="0"
  style="border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.1);"
  title="${client.name} - AI Assistant">
</iframe>`
  }

  const getFloatingWidgetCode = () => {
    return `<!-- ${client.name} Floating Widget -->
<div id="voicebot-widget-${client.id}"></div>
<script>
(function() {
  var widget = document.createElement('div');
  widget.style.position = 'fixed';
  widget.style.${widgetConfig.position.includes("bottom") ? "bottom" : "top"} = '20px';
  widget.style.${widgetConfig.position.includes("right") ? "right" : "left"} = '20px';
  widget.style.width = '60px';
  widget.style.height = '60px';
  widget.style.borderRadius = '50%';
  widget.style.backgroundColor = '${client.branding?.primaryColor || "#3b82f6"}';
  widget.style.cursor = 'pointer';
  widget.style.zIndex = '9999';
  widget.style.display = 'flex';
  widget.style.alignItems = 'center';
  widget.style.justifyContent = 'center';
  widget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.2)';
  widget.innerHTML = '<svg width="24" height="24" fill="white" viewBox="0 0 24 24"><path d="M20 2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h4l4 4 4-4h4c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>';
  
  var iframe = document.createElement('iframe');
  iframe.src = '${urls.widgetUrl}';
  iframe.style.position = 'fixed';
  iframe.style.${widgetConfig.position.includes("bottom") ? "bottom" : "top"} = '90px';
  iframe.style.${widgetConfig.position.includes("right") ? "right" : "left"} = '20px';
  iframe.style.width = '${widgetConfig.width}px';
  iframe.style.height = '${widgetConfig.height}px';
  iframe.style.border = 'none';
  iframe.style.borderRadius = '12px';
  iframe.style.boxShadow = '0 8px 24px rgba(0,0,0,0.2)';
  iframe.style.zIndex = '9998';
  iframe.style.display = 'none';
  iframe.title = '${client.name} - AI Assistant';
  
  widget.onclick = function() {
    iframe.style.display = iframe.style.display === 'none' ? 'block' : 'none';
  };
  
  document.body.appendChild(widget);
  document.body.appendChild(iframe);
})();
</script>`
  }

  const getReactComponentCode = () => {
    return `import React from 'react';

const ${client.name.replace(/[^a-zA-Z0-9]/g, "")}Widget = () => {
  return (
    <iframe 
      src="${urls.widgetUrl}"
      width="${widgetConfig.width}"
      height="${widgetConfig.height}"
      frameBorder="0"
      style={{
        borderRadius: '8px',
        boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
      }}
      title="${client.name} - AI Assistant"
    />
  );
};

export default ${client.name.replace(/[^a-zA-Z0-9]/g, "")}Widget;`
  }

  const getBotTypeLabel = (type: string) => {
    switch (type) {
      case "voice":
        return "Voice Only"
      case "chat":
        return "Chat Only"
      case "hybrid":
        return "Voice + Chat"
      case "multimodal":
        return "Voice + Chat + Image"
      case "chat-image":
        return "Chat + Image"
      default:
        return type
    }
  }

  const tabs = [
    { id: "direct-link", label: "Direct Link" },
    { id: "embed", label: "Embed Widget" },
    { id: "floating", label: "Floating Widget" },
  ]

  return (
    <div className="w-full space-y-6 max-h-[70vh] overflow-y-auto">
      {/* Bot Info Summary */}
      <div className="p-4 bg-gray-50 rounded-lg border">
        <h3 className="font-semibold text-lg mb-2">{client.name}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-gray-600">
          <p>
            <strong>Use Case:</strong> {client.useCase}
          </p>
          <p>
            <strong>Type:</strong> {getBotTypeLabel(client.type)}
          </p>
          <p>
            <strong>Status:</strong> {client.isActive ? "Active" : "Inactive"}
          </p>
          <p>
            <strong>Webhook:</strong> {client.webhookUrl.substring(0, 50)}...
          </p>
        </div>
      </div>

      {/* Error Warning */}
      {urls.error && (
        <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
          <p className="text-sm text-yellow-800">⚠️ {urls.error}</p>
        </div>
      )}

      {/* Info Banner */}
      <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
        <p className="text-sm text-blue-800">
          ✅ Links include all bot data for reliable sharing across any environment
        </p>
      </div>

      {/* Custom Tab Navigation */}
      <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as TabType)}
            className={`flex-1 px-3 py-2 text-sm font-medium rounded-md transition-colors ${
              activeTab === tab.id
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="space-y-6">
        {activeTab === "direct-link" && (
          <div className="space-y-4">
            <div>
              <Label className="text-base font-medium">Direct Bot Link</Label>
              <p className="text-sm text-gray-600 mb-3">
                Share this link to give users direct access to your bot. All bot data is embedded for reliability!
              </p>
              <div className="flex items-center gap-2">
                <Input value={urls.directLink} readOnly className="font-mono text-sm" />
                <Button size="sm" variant="outline" onClick={() => copyToClipboard(urls.directLink, "direct-link")}>
                  {copiedItem === "direct-link" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </Button>
                <Button size="sm" variant="outline" onClick={testDirectLink}>
                  <ExternalLink className="w-4 h-4" />
                </Button>
              </div>

              {/* URL Info */}
              <div className="mt-2 p-2 bg-gray-50 rounded text-xs">
                <p className="text-gray-600">✅ Data Embedded: All bot settings included in URL</p>
                <p className="text-gray-500">
                  Bot ID: {client.id} | URL Length: {urls.directLink.length} chars | Branding:{" "}
                  {client.branding ? "✅" : "❌"}
                </p>
              </div>
            </div>

            {/* Simple Preview Card */}
            <div className="mt-6">
              <Label className="text-base font-medium">Preview</Label>
              <div className="mt-2 p-4 border rounded-lg bg-gray-50">
                <div className="flex items-center gap-3 mb-3">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: client.branding?.primaryColor || "#3b82f6" }}
                  >
                    {client.branding?.logo ? (
                      <img
                        src={client.branding.logo || "/placeholder.svg"}
                        alt="Bot logo"
                        className="w-8 h-8 object-contain rounded-full"
                      />
                    ) : (
                      <span className="text-white font-semibold">{client.name.charAt(0)}</span>
                    )}
                  </div>
                  <div>
                    <h3 className="font-semibold">{client.name}</h3>
                    <p className="text-sm text-gray-600">{getBotTypeLabel(client.type)}</p>
                  </div>
                </div>
                <p className="text-sm text-gray-700">{client.useCase}</p>
                <div className="mt-3 flex gap-2">
                  <div
                    className="px-3 py-1 text-white text-xs rounded-full"
                    style={{ backgroundColor: client.branding?.primaryColor || "#3b82f6" }}
                  >
                    {getBotTypeLabel(client.type)}
                  </div>
                  <div className="px-3 py-1 bg-green-100 text-green-800 text-xs rounded-full">
                    {client.isActive ? "Active" : "Inactive"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "embed" && (
          <div className="space-y-6">
            <div>
              <Label className="text-base font-medium">Widget Configuration</Label>
              <div className="grid grid-cols-2 gap-4 mt-3">
                <div>
                  <Label>Width (px)</Label>
                  <Input
                    value={widgetConfig.width}
                    onChange={(e) => setWidgetConfig((prev) => ({ ...prev, width: e.target.value }))}
                    placeholder="400"
                  />
                </div>
                <div>
                  <Label>Height (px)</Label>
                  <Input
                    value={widgetConfig.height}
                    onChange={(e) => setWidgetConfig((prev) => ({ ...prev, height: e.target.value }))}
                    placeholder="600"
                  />
                </div>
              </div>
            </div>

            <div>
              <Label className="text-base font-medium">HTML Embed Code</Label>
              <p className="text-sm text-gray-600 mb-3">
                Copy this code and paste it into your website where you want the bot to appear.
              </p>
              <div className="relative">
                <Textarea value={getEmbedCode()} readOnly rows={8} className="font-mono text-sm pr-12" />
                <Button
                  size="sm"
                  variant="outline"
                  className="absolute top-2 right-2 bg-white"
                  onClick={() => copyToClipboard(getEmbedCode(), "embed-html")}
                >
                  {copiedItem === "embed-html" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
            </div>

            <div>
              <Label className="text-base font-medium">React Component</Label>
              <p className="text-sm text-gray-600 mb-3">Use this component in your React/Next.js application.</p>
              <div className="relative">
                <Textarea value={getReactComponentCode()} readOnly rows={12} className="font-mono text-sm pr-12" />
                <Button
                  size="sm"
                  variant="outline"
                  className="absolute top-2 right-2 bg-white"
                  onClick={() => copyToClipboard(getReactComponentCode(), "embed-react")}
                >
                  {copiedItem === "embed-react" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
            </div>
          </div>
        )}

        {activeTab === "floating" && (
          <div className="space-y-6">
            <div>
              <Label className="text-base font-medium">Floating Widget Configuration</Label>
              <div className="grid grid-cols-2 gap-4 mt-3">
                <div>
                  <Label>Position</Label>
                  <select
                    value={widgetConfig.position}
                    onChange={(e) => setWidgetConfig((prev) => ({ ...prev, position: e.target.value }))}
                    className="w-full p-2 border border-gray-300 rounded-md"
                  >
                    <option value="bottom-right">Bottom Right</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="top-right">Top Right</option>
                    <option value="top-left">Top Left</option>
                  </select>
                </div>
                <div>
                  <Label>Theme</Label>
                  <select
                    value={widgetConfig.theme}
                    onChange={(e) => setWidgetConfig((prev) => ({ ...prev, theme: e.target.value }))}
                    className="w-full p-2 border border-gray-300 rounded-md"
                  >
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <Label className="text-base font-medium">Floating Widget Code</Label>
              <p className="text-sm text-gray-600 mb-3">
                This creates a floating chat button that opens your bot when clicked. Perfect for websites!
              </p>
              <div className="relative">
                <Textarea value={getFloatingWidgetCode()} readOnly rows={15} className="font-mono text-sm pr-12" />
                <Button
                  size="sm"
                  variant="outline"
                  className="absolute top-2 right-2 bg-white"
                  onClick={() => copyToClipboard(getFloatingWidgetCode(), "floating-widget")}
                >
                  {copiedItem === "floating-widget" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
            </div>

            {/* Floating Widget Preview */}
            <div className="mt-6">
              <Label className="text-base font-medium">Preview</Label>
              <div className="mt-2 p-6 border rounded-lg bg-gray-50 relative" style={{ minHeight: "200px" }}>
                <p className="text-sm text-gray-600 mb-4">Preview of floating widget position:</p>
                <div
                  className="absolute w-12 h-12 rounded-full flex items-center justify-center shadow-lg cursor-pointer"
                  style={{
                    backgroundColor: client.branding?.primaryColor || "#3b82f6",
                    [widgetConfig.position.includes("bottom") ? "bottom" : "top"]: "20px",
                    [widgetConfig.position.includes("right") ? "right" : "left"]: "20px",
                  }}
                >
                  <svg width="20" height="20" fill="white" viewBox="0 0 24 24">
                    <path d="M20 2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h4l4 4 4-4h4c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
