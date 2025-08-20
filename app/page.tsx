"use client"

import type React from "react"

import { useState, useEffect } from "react"
// Removed lead capture navigation
import { Plus, Phone, Settings, Play, Trash2, Edit, Power, PowerOff, Share2, Palette } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { useToast } from "@/hooks/use-toast"
import VoicebotInterface from "@/components/voicebot-interface"
import ChatbotInterface from "@/components/chatbot-interface"
import WebhookDebugger from "@/components/webhook-debugger"
import BotSharing from "@/components/bot-sharing"
import BotBrandingSettings from "@/components/bot-branding-settings"
import HybridBotInterface from "@/components/hybrid-bot-interface"
import MultimodalBotInterface from "@/components/multimodal-bot-interface"

interface Client {
  id: string
  name: string
  useCase: string
  webhookUrl: string
  isActive: boolean
  createdAt: string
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

export default function Dashboard() {
  const [clients, setClients] = useState<Client[]>([])
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [selectedClient, setSelectedClient] = useState<Client | null>(null)
  const [interfaceMode, setInterfaceMode] = useState<"voice" | "chat">("voice")
  const { toast } = useToast()
  const [sharingClient, setSharingClient] = useState<Client | null>(null)
  const [brandingClient, setBrandingClient] = useState<Client | null>(null)
  const [editingClient, setEditingClient] = useState<Client | null>(null)

  // Load from localStorage first, then merge with server results
  useEffect(() => {
    const savedClients = localStorage.getItem("voicebot-clients")
    if (savedClients) {
      setClients(JSON.parse(savedClients))
    }

    ;(async () => {
      try {
        const res = await fetch("/api/clients", { cache: "no-store" })
        if (res.ok) {
          const data = await res.json()
          const items = Array.isArray(data.items) ? data.items : []
          if (items.length) {
            setClients((prev) => {
              const byId = new Map(prev.map((c) => [c.id, c]))
              for (const it of items) byId.set(it.id, it)
              return Array.from(byId.values())
            })
          }
        }
      } catch (e) {
        console.error("Failed to fetch clients from server", e)
      }
    })()
  }, [])

  // Save clients to localStorage whenever clients change
  useEffect(() => {
    localStorage.setItem("voicebot-clients", JSON.stringify(clients))
  }, [clients])

  const addClient = async (clientData: Omit<Client, "id" | "createdAt">) => {
    const newClient: Client = {
      ...clientData,
      id: Date.now().toString(),
      createdAt: new Date().toISOString(),
    }
    setClients((prev) => [...prev, newClient])
    setIsAddDialogOpen(false)
    toast({
      title: "Client Added",
      description: `${clientData.name} has been successfully added.`,
    })

    try {
      await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newClient),
      })
    } catch (err) {
      console.error("Failed to persist client", err)
    }
  }

  const toggleClient = (id: string) => {
    setClients((prev) => prev.map((client) => (client.id === id ? { ...client, isActive: !client.isActive } : client)))
  }

  const deleteClient = async (id: string) => {
    setClients((prev) => prev.filter((client) => client.id !== id))
    toast({
      title: "Client Deleted",
      description: "Client has been successfully removed.",
    })

    try {
      await fetch(`/api/clients?id=${encodeURIComponent(id)}`, { method: "DELETE" })
    } catch (err) {
      console.error("Failed to delete client on server", err)
    }
  }

  const testClient = (client: Client) => {
    setSelectedClient(client)
    setInterfaceMode(client.type === "chat" ? "chat" : "voice")
  }

  const saveBranding = (clientId: string, branding: any) => {
    setClients((prev) => prev.map((client) => (client.id === clientId ? { ...client, branding } : client)))
    setBrandingClient(null)
    toast({
      title: "Branding Updated",
      description: "Bot appearance has been customized successfully.",
    })
  }

  const editClient = (clientData: Omit<Client, "id" | "createdAt">, clientId: string) => {
    setClients((prev) => prev.map((client) => (client.id === clientId ? { ...client, ...clientData } : client)))
    setEditingClient(null)
    toast({
      title: "Client Updated",
      description: `${clientData.name} has been successfully updated.`,
    })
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

  const getBotTypeVariant = (type: string) => {
    switch (type) {
      case "voice":
        return "default"
      case "chat":
        return "secondary"
      case "hybrid":
        return "outline"
      case "multimodal":
        return "destructive"
      case "chat-image":
        return "default"
      default:
        return "outline"
    }
  }

  if (selectedClient) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="container mx-auto p-4">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Testing: {selectedClient.name}</h1>
              <p className="text-gray-600">{selectedClient.useCase}</p>
              <p className="text-sm text-gray-500 mt-1">Webhook: {selectedClient.webhookUrl}</p>
              <Badge variant={getBotTypeVariant(selectedClient.type)} className="mt-2">
                {getBotTypeLabel(selectedClient.type)}
              </Badge>
            </div>
            <div className="flex items-center gap-4">
              <Button variant="outline" onClick={() => setSelectedClient(null)}>
                Back to Dashboard
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              {selectedClient.type === "hybrid" ? (
                <HybridBotInterface client={selectedClient} />
              ) : selectedClient.type === "multimodal" || selectedClient.type === "chat-image" ? (
                <MultimodalBotInterface client={selectedClient} />
              ) : selectedClient.type === "voice" ? (
                <VoicebotInterface client={selectedClient} />
              ) : (
                <ChatbotInterface client={selectedClient} />
              )}
            </div>
            <div>
              <WebhookDebugger client={selectedClient} />
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Voicebot Dashboard</h1>
            <p className="text-gray-600 mt-2">Manage your n8n-powered voice, chat, and multimodal bots</p>
          </div>
          <div className="flex items-center gap-2">
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button className="bg-blue-600 hover:bg-blue-700">
                  <Plus className="w-4 h-4 mr-2" />
                  Add New Client
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                  <DialogTitle>Add New Client</DialogTitle>
                  <DialogDescription>
                    Configure a new bot client with n8n webhook integration. Choose from voice, chat, or multimodal
                    options.
                  </DialogDescription>
                </DialogHeader>
                <AddClientForm onSubmit={addClient} />
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Clients</CardTitle>
              <Settings className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{clients.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Bots</CardTitle>
              <Power className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{clients.filter((c) => c.isActive).length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Voice Bots</CardTitle>
              <Phone className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">
                {clients.filter((c) => c.type === "voice" || c.type === "hybrid" || c.type === "multimodal").length}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Multimodal Bots</CardTitle>
              <div className="h-4 w-4 bg-gradient-to-r from-purple-500 to-pink-500 rounded" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-600">
                {clients.filter((c) => c.type === "multimodal" || c.type === "chat-image").length}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Client List */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {clients.map((client) => (
            <Card key={client.id} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{client.name}</CardTitle>
                  <div className="flex items-center gap-2">
                    <Badge variant={getBotTypeVariant(client.type)}>{getBotTypeLabel(client.type)}</Badge>
                    <Switch checked={client.isActive} onCheckedChange={() => toggleClient(client.id)} />
                  </div>
                </div>
                <CardDescription className="line-clamp-2">{client.useCase}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {client.isActive ? (
                      <Power className="w-4 h-4 text-green-600" />
                    ) : (
                      <PowerOff className="w-4 h-4 text-gray-400" />
                    )}
                    <span className="text-sm text-gray-600">{client.isActive ? "Active" : "Inactive"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" onClick={() => testClient(client)} disabled={!client.isActive}>
                      <Play className="w-4 h-4" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setSharingClient(client)}>
                      <Share2 className="w-4 h-4" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setBrandingClient(client)}>
                      <Palette className="w-4 h-4" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setEditingClient(client)}>
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => deleteClient(client.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {clients.length === 0 && (
          <div className="text-center py-12">
            <div className="w-24 h-24 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
              <Phone className="w-12 h-12 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No clients yet</h3>
            <p className="text-gray-600 mb-4">
              Get started by adding your first bot client with voice, chat, or multimodal capabilities.
            </p>
            <Button onClick={() => setIsAddDialogOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add Your First Client
            </Button>
          </div>
        )}
      </div>
      <Dialog open={!!sharingClient} onOpenChange={() => setSharingClient(null)}>
        <DialogContent className="sm:max-w-[900px] max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle>Share & Embed Bot</DialogTitle>
            <DialogDescription>Get direct links and embed codes for {sharingClient?.name}</DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-hidden">{sharingClient && <BotSharing client={sharingClient} />}</div>
        </DialogContent>
      </Dialog>
      <Dialog open={!!brandingClient} onOpenChange={() => setBrandingClient(null)}>
        <DialogContent className="sm:max-w-[1200px] max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Customize Bot Appearance</DialogTitle>
            <DialogDescription>
              Personalize {brandingClient?.name} with custom colors, logo, and styling
            </DialogDescription>
          </DialogHeader>
          {brandingClient && (
            <BotBrandingSettings
              client={brandingClient}
              onSave={(branding) => saveBranding(brandingClient.id, branding)}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={!!editingClient} onOpenChange={() => setEditingClient(null)}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit Client</DialogTitle>
            <DialogDescription>Update the configuration for {editingClient?.name}</DialogDescription>
          </DialogHeader>
          {editingClient && (
            <EditClientForm client={editingClient} onSubmit={(data) => editClient(data, editingClient.id)} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function AddClientForm({ onSubmit }: { onSubmit: (data: Omit<Client, "id" | "createdAt">) => void }) {
  const [formData, setFormData] = useState({
    name: "",
    useCase: "",
    webhookUrl: "",
    isActive: true,
    type: "voice" as "voice" | "chat" | "hybrid" | "multimodal" | "chat-image",
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name || !formData.webhookUrl) return
    onSubmit(formData)
    setFormData({
      name: "",
      useCase: "",
      webhookUrl: "",
      isActive: true,
      type: "voice",
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="name">Client Name</Label>
        <Input
          id="name"
          value={formData.name}
          onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
          placeholder="e.g., Customer Support Bot"
          required
        />
      </div>

      <div>
        <Label htmlFor="useCase">Use Case Description</Label>
        <Textarea
          id="useCase"
          value={formData.useCase}
          onChange={(e) => setFormData((prev) => ({ ...prev, useCase: e.target.value }))}
          placeholder="Describe what this bot will be used for..."
          rows={3}
        />
      </div>

      <div>
        <Label htmlFor="type">Bot Type</Label>
        <select
          id="type"
          value={formData.type}
          onChange={(e) => setFormData((prev) => ({ ...prev, type: e.target.value as any }))}
          className="w-full p-2 border border-gray-300 rounded-md"
        >
          <option value="voice">Voice Only</option>
          <option value="chat">Chat Only</option>
          <option value="hybrid">Voice + Chat</option>
          <option value="multimodal">Voice + Chat + Image</option>
          <option value="chat-image">Chat + Image</option>
        </select>
      </div>

      <div>
        <Label htmlFor="webhookUrl">n8n Webhook URL</Label>
        <Input
          id="webhookUrl"
          value={formData.webhookUrl}
          onChange={(e) => setFormData((prev) => ({ ...prev, webhookUrl: e.target.value }))}
          placeholder="https://your-n8n-instance.com/webhook/..."
          required
        />
      </div>

      <div className="flex items-center space-x-2">
        <Switch
          id="isActive"
          checked={formData.isActive}
          onCheckedChange={(checked) => setFormData((prev) => ({ ...prev, isActive: checked }))}
        />
        <Label htmlFor="isActive">Activate immediately</Label>
      </div>

      <Button type="submit" className="w-full">
        Add Client
      </Button>
    </form>
  )
}

function EditClientForm({
  client,
  onSubmit,
}: { client: Client; onSubmit: (data: Omit<Client, "id" | "createdAt">) => void }) {
  const [formData, setFormData] = useState({
    name: client.name,
    useCase: client.useCase,
    webhookUrl: client.webhookUrl,
    isActive: client.isActive,
    type: client.type as "voice" | "chat" | "hybrid" | "multimodal" | "chat-image",
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name || !formData.webhookUrl) return
    onSubmit(formData)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="name">Client Name</Label>
        <Input
          id="name"
          value={formData.name}
          onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
          placeholder="e.g., Customer Support Bot"
          required
        />
      </div>

      <div>
        <Label htmlFor="useCase">Use Case Description</Label>
        <Textarea
          id="useCase"
          value={formData.useCase}
          onChange={(e) => setFormData((prev) => ({ ...prev, useCase: e.target.value }))}
          placeholder="Describe what this bot will be used for..."
          rows={3}
        />
      </div>

      <div>
        <Label htmlFor="type">Bot Type</Label>
        <select
          id="type"
          value={formData.type}
          onChange={(e) => setFormData((prev) => ({ ...prev, type: e.target.value as any }))}
          className="w-full p-2 border border-gray-300 rounded-md"
        >
          <option value="voice">Voice Only</option>
          <option value="chat">Chat Only</option>
          <option value="hybrid">Voice + Chat</option>
          <option value="multimodal">Voice + Chat + Image</option>
          <option value="chat-image">Chat + Image</option>
        </select>
      </div>

      <div>
        <Label htmlFor="webhookUrl">n8n Webhook URL</Label>
        <Input
          id="webhookUrl"
          value={formData.webhookUrl}
          onChange={(e) => setFormData((prev) => ({ ...prev, webhookUrl: e.target.value }))}
          placeholder="https://your-n8n-instance.com/webhook/..."
          required
        />
      </div>

      <div className="flex items-center space-x-2">
        <Switch
          id="isActive"
          checked={formData.isActive}
          onCheckedChange={(checked) => setFormData((prev) => ({ ...prev, isActive: checked }))}
        />
        <Label htmlFor="isActive">Activate immediately</Label>
      </div>

      <Button type="submit" className="w-full">
        Update Client
      </Button>
    </form>
  )
}
