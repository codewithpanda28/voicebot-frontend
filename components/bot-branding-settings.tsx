"use client"

import type React from "react"

import { useState } from "react"
import { Upload, Eye, Save, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"

interface BrandingSettings {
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

interface Client {
  id: string
  name: string
  useCase: string
  webhookUrl: string
  isActive: boolean
  type: "voice" | "chat" | "hybrid" | "multimodal" | "chat-image"
  branding?: BrandingSettings
}

interface BotBrandingSettingsProps {
  client: Client
  onSave: (branding: BrandingSettings) => void
}

const defaultBranding: BrandingSettings = {
  primaryColor: "#3b82f6",
  secondaryColor: "#1d4ed8",
  backgroundColor: "#ffffff",
  textColor: "#1f2937",
  botMessageColor: "#f3f4f6",
  userMessageColor: "#3b82f6",
  borderRadius: "8px",
  fontFamily: "Inter, sans-serif",
}

const colorPresets = [
  { name: "Blue", primary: "#3b82f6", secondary: "#1d4ed8" },
  { name: "Green", primary: "#10b981", secondary: "#059669" },
  { name: "Purple", primary: "#8b5cf6", secondary: "#7c3aed" },
  { name: "Red", primary: "#ef4444", secondary: "#dc2626" },
  { name: "Orange", primary: "#f97316", secondary: "#ea580c" },
  { name: "Pink", primary: "#ec4899", secondary: "#db2777" },
  { name: "Indigo", primary: "#6366f1", secondary: "#4f46e5" },
  { name: "Teal", primary: "#14b8a6", secondary: "#0d9488" },
]

export default function BotBrandingSettings({ client, onSave }: BotBrandingSettingsProps) {
  const [branding, setBranding] = useState<BrandingSettings>({
    ...defaultBranding,
    ...client.branding,
  })
  const [previewMode, setPreviewMode] = useState(false)
  const { toast } = useToast()

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        toast({
          title: "File too large",
          description: "Please select an image smaller than 2MB",
          variant: "destructive",
        })
        return
      }

      const reader = new FileReader()
      reader.onload = (e) => {
        setBranding((prev) => ({
          ...prev,
          logo: e.target?.result as string,
        }))
      }
      reader.readAsDataURL(file)
    }
  }

  const applyColorPreset = (preset: (typeof colorPresets)[0]) => {
    setBranding((prev) => ({
      ...prev,
      primaryColor: preset.primary,
      secondaryColor: preset.secondary,
      userMessageColor: preset.primary,
    }))
  }

  const resetToDefault = () => {
    setBranding(defaultBranding)
    toast({
      title: "Reset to Default",
      description: "Branding settings have been reset to default values",
    })
  }

  const handleSave = () => {
    onSave(branding)
    toast({
      title: "Branding Saved",
      description: "Bot appearance has been updated successfully",
    })
  }

  const generatePreviewStyle = () =>
    ({
      "--primary-color": branding.primaryColor,
      "--secondary-color": branding.secondaryColor,
      "--background-color": branding.backgroundColor,
      "--text-color": branding.textColor,
      "--bot-message-color": branding.botMessageColor,
      "--user-message-color": branding.userMessageColor,
      "--border-radius": branding.borderRadius,
      "--font-family": branding.fontFamily,
    }) as React.CSSProperties

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Bot Branding Settings</h2>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setPreviewMode(!previewMode)}>
            <Eye className="w-4 h-4 mr-2" />
            {previewMode ? "Hide Preview" : "Show Preview"}
          </Button>
          <Button variant="outline" onClick={resetToDefault}>
            <RotateCcw className="w-4 h-4 mr-2" />
            Reset
          </Button>
          <Button onClick={handleSave}>
            <Save className="w-4 h-4 mr-2" />
            Save Changes
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Settings Panel */}
        <div className="space-y-6">
          {/* Logo Upload */}
          <Card>
            <CardHeader>
              <CardTitle>Logo & Branding</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Bot Logo</Label>
                <div className="mt-2 flex items-center gap-4">
                  {branding.logo && (
                    <img
                      src={branding.logo || "/placeholder.svg"}
                      alt="Bot logo"
                      className="w-16 h-16 object-contain rounded-lg border"
                    />
                  )}
                  <div>
                    <Input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                      id="logo-upload"
                    />
                    <Label htmlFor="logo-upload" className="cursor-pointer">
                      <Button variant="outline" asChild>
                        <span>
                          <Upload className="w-4 h-4 mr-2" />
                          Upload Logo
                        </span>
                      </Button>
                    </Label>
                    <p className="text-xs text-gray-500 mt-1">Max 2MB, PNG/JPG recommended</p>
                  </div>
                </div>
              </div>

              <div>
                <Label htmlFor="welcomeMessage">Welcome Message</Label>
                <Textarea
                  id="welcomeMessage"
                  value={branding.welcomeMessage || ""}
                  onChange={(e) => setBranding((prev) => ({ ...prev, welcomeMessage: e.target.value }))}
                  placeholder="Enter a custom welcome message..."
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>

          {/* Color Presets */}
          <Card>
            <CardHeader>
              <CardTitle>Color Presets</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-4 gap-2">
                {colorPresets.map((preset) => (
                  <Button
                    key={preset.name}
                    variant="outline"
                    className="h-12 p-2 bg-transparent"
                    onClick={() => applyColorPreset(preset)}
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded-full" style={{ backgroundColor: preset.primary }} />
                      <span className="text-xs">{preset.name}</span>
                    </div>
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Custom Colors */}
          <Card>
            <CardHeader>
              <CardTitle>Custom Colors</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="primaryColor">Primary Color</Label>
                  <div className="flex items-center gap-2 mt-1">
                    <Input
                      type="color"
                      id="primaryColor"
                      value={branding.primaryColor}
                      onChange={(e) => setBranding((prev) => ({ ...prev, primaryColor: e.target.value }))}
                      className="w-12 h-10 p-1 border rounded"
                    />
                    <Input
                      type="text"
                      value={branding.primaryColor}
                      onChange={(e) => setBranding((prev) => ({ ...prev, primaryColor: e.target.value }))}
                      className="flex-1"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="secondaryColor">Secondary Color</Label>
                  <div className="flex items-center gap-2 mt-1">
                    <Input
                      type="color"
                      id="secondaryColor"
                      value={branding.secondaryColor}
                      onChange={(e) => setBranding((prev) => ({ ...prev, secondaryColor: e.target.value }))}
                      className="w-12 h-10 p-1 border rounded"
                    />
                    <Input
                      type="text"
                      value={branding.secondaryColor}
                      onChange={(e) => setBranding((prev) => ({ ...prev, secondaryColor: e.target.value }))}
                      className="flex-1"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="backgroundColor">Background Color</Label>
                  <div className="flex items-center gap-2 mt-1">
                    <Input
                      type="color"
                      id="backgroundColor"
                      value={branding.backgroundColor}
                      onChange={(e) => setBranding((prev) => ({ ...prev, backgroundColor: e.target.value }))}
                      className="w-12 h-10 p-1 border rounded"
                    />
                    <Input
                      type="text"
                      value={branding.backgroundColor}
                      onChange={(e) => setBranding((prev) => ({ ...prev, backgroundColor: e.target.value }))}
                      className="flex-1"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="textColor">Text Color</Label>
                  <div className="flex items-center gap-2 mt-1">
                    <Input
                      type="color"
                      id="textColor"
                      value={branding.textColor}
                      onChange={(e) => setBranding((prev) => ({ ...prev, textColor: e.target.value }))}
                      className="w-12 h-10 p-1 border rounded"
                    />
                    <Input
                      type="text"
                      value={branding.textColor}
                      onChange={(e) => setBranding((prev) => ({ ...prev, textColor: e.target.value }))}
                      className="flex-1"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="botMessageColor">Bot Message Color</Label>
                  <div className="flex items-center gap-2 mt-1">
                    <Input
                      type="color"
                      id="botMessageColor"
                      value={branding.botMessageColor}
                      onChange={(e) => setBranding((prev) => ({ ...prev, botMessageColor: e.target.value }))}
                      className="w-12 h-10 p-1 border rounded"
                    />
                    <Input
                      type="text"
                      value={branding.botMessageColor}
                      onChange={(e) => setBranding((prev) => ({ ...prev, botMessageColor: e.target.value }))}
                      className="flex-1"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="userMessageColor">User Message Color</Label>
                  <div className="flex items-center gap-2 mt-1">
                    <Input
                      type="color"
                      id="userMessageColor"
                      value={branding.userMessageColor}
                      onChange={(e) => setBranding((prev) => ({ ...prev, userMessageColor: e.target.value }))}
                      className="w-12 h-10 p-1 border rounded"
                    />
                    <Input
                      type="text"
                      value={branding.userMessageColor}
                      onChange={(e) => setBranding((prev) => ({ ...prev, userMessageColor: e.target.value }))}
                      className="flex-1"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Typography & Layout */}
          <Card>
            <CardHeader>
              <CardTitle>Typography & Layout</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="fontFamily">Font Family</Label>
                <select
                  id="fontFamily"
                  value={branding.fontFamily}
                  onChange={(e) => setBranding((prev) => ({ ...prev, fontFamily: e.target.value }))}
                  className="w-full p-2 border border-gray-300 rounded-md mt-1"
                >
                  <option value="Inter, sans-serif">Inter</option>
                  <option value="Roboto, sans-serif">Roboto</option>
                  <option value="Open Sans, sans-serif">Open Sans</option>
                  <option value="Lato, sans-serif">Lato</option>
                  <option value="Poppins, sans-serif">Poppins</option>
                  <option value="Montserrat, sans-serif">Montserrat</option>
                  <option value="Arial, sans-serif">Arial</option>
                  <option value="Georgia, serif">Georgia</option>
                </select>
              </div>

              <div>
                <Label htmlFor="borderRadius">Border Radius</Label>
                <select
                  id="borderRadius"
                  value={branding.borderRadius}
                  onChange={(e) => setBranding((prev) => ({ ...prev, borderRadius: e.target.value }))}
                  className="w-full p-2 border border-gray-300 rounded-md mt-1"
                >
                  <option value="4px">Small (4px)</option>
                  <option value="8px">Medium (8px)</option>
                  <option value="12px">Large (12px)</option>
                  <option value="16px">Extra Large (16px)</option>
                  <option value="24px">Rounded (24px)</option>
                </select>
              </div>
            </CardContent>
          </Card>

          {/* Advanced CSS */}
          <Card>
            <CardHeader>
              <CardTitle>Advanced Styling</CardTitle>
            </CardHeader>
            <CardContent>
              <div>
                <Label htmlFor="customCSS">Custom CSS</Label>
                <Textarea
                  id="customCSS"
                  value={branding.customCSS || ""}
                  onChange={(e) => setBranding((prev) => ({ ...prev, customCSS: e.target.value }))}
                  placeholder="/* Add custom CSS here */
.bot-container {
  box-shadow: 0 4px 12px rgba(0,0,0,0.1);
}

.message-bubble {
  transition: all 0.3s ease;
}"
                  rows={8}
                  className="font-mono text-sm"
                />
                <p className="text-xs text-gray-500 mt-1">Add custom CSS to further customize the bot appearance</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Preview Panel */}
        {previewMode && (
          <div className="lg:sticky lg:top-4">
            <Card>
              <CardHeader>
                <CardTitle>Live Preview</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="border rounded-lg overflow-hidden" style={generatePreviewStyle()}>
                  {/* Preview Header */}
                  <div
                    className="p-4 border-b flex items-center gap-3"
                    style={{
                      backgroundColor: "var(--background-color)",
                      color: "var(--text-color)",
                      fontFamily: "var(--font-family)",
                    }}
                  >
                    {branding.logo && (
                      <img
                        src={branding.logo || "/placeholder.svg"}
                        alt="Bot logo"
                        className="w-8 h-8 object-contain"
                      />
                    )}
                    <div>
                      <h3 className="font-semibold">{client.name}</h3>
                      <p className="text-sm opacity-70">Online</p>
                    </div>
                  </div>

                  {/* Preview Messages */}
                  <div
                    className="p-4 space-y-3 h-64 overflow-y-auto"
                    style={{
                      backgroundColor: "var(--background-color)",
                      fontFamily: "var(--font-family)",
                    }}
                  >
                    {/* Bot Welcome Message */}
                    <div className="flex justify-start">
                      <div
                        className="max-w-xs px-4 py-2 text-sm"
                        style={{
                          backgroundColor: "var(--bot-message-color)",
                          color: "var(--text-color)",
                          borderRadius: "var(--border-radius)",
                        }}
                      >
                        {branding.welcomeMessage || `Hello! I'm ${client.name}. How can I help you today?`}
                      </div>
                    </div>

                    {/* User Message */}
                    <div className="flex justify-end">
                      <div
                        className="max-w-xs px-4 py-2 text-sm text-white"
                        style={{
                          backgroundColor: "var(--user-message-color)",
                          borderRadius: "var(--border-radius)",
                        }}
                      >
                        Hello! Can you help me with my question?
                      </div>
                    </div>

                    {/* Bot Response */}
                    <div className="flex justify-start">
                      <div
                        className="max-w-xs px-4 py-2 text-sm"
                        style={{
                          backgroundColor: "var(--bot-message-color)",
                          color: "var(--text-color)",
                          borderRadius: "var(--border-radius)",
                        }}
                      >
                        Of course! I'd be happy to help you. What would you like to know?
                      </div>
                    </div>
                  </div>

                  {/* Preview Input */}
                  <div
                    className="p-4 border-t"
                    style={{
                      backgroundColor: "var(--background-color)",
                    }}
                  >
                    <div className="flex gap-2">
                      <div
                        className="flex-1 px-3 py-2 border text-sm"
                        style={{
                          borderRadius: "var(--border-radius)",
                          fontFamily: "var(--font-family)",
                        }}
                      >
                        Type your message...
                      </div>
                      <div
                        className="px-4 py-2 text-white text-sm font-medium"
                        style={{
                          backgroundColor: "var(--primary-color)",
                          borderRadius: "var(--border-radius)",
                        }}
                      >
                        Send
                      </div>
                    </div>
                  </div>
                </div>

                {/* Custom CSS Preview */}
                {branding.customCSS && (
                  <div className="mt-4">
                    <style dangerouslySetInnerHTML={{ __html: branding.customCSS }} />
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}
