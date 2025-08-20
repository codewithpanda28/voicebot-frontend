"use client"

import type React from "react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"

interface Client {
  id: string
  name: string
  useCase: string
  webhookUrl: string
  isActive: boolean
  createdAt: string
  type: "voice" | "chat" | "hybrid"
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

interface EditClientFormProps {
  client: Client
  onSubmit: (data: Omit<Client, "id" | "createdAt">) => void
}

export default function EditClientForm({ client, onSubmit }: EditClientFormProps) {
  const [formData, setFormData] = useState({
    name: client.name,
    useCase: client.useCase,
    webhookUrl: client.webhookUrl,
    isActive: client.isActive,
    type: client.type,
    branding: client.branding,
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name || !formData.webhookUrl) return
    onSubmit(formData)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="edit-name">Client Name</Label>
        <Input
          id="edit-name"
          value={formData.name}
          onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
          placeholder="e.g., Customer Support Bot"
          required
        />
      </div>

      <div>
        <Label htmlFor="edit-useCase">Use Case Description</Label>
        <Textarea
          id="edit-useCase"
          value={formData.useCase}
          onChange={(e) => setFormData((prev) => ({ ...prev, useCase: e.target.value }))}
          placeholder="Describe what this bot will be used for..."
          rows={3}
        />
      </div>

      <div>
        <Label htmlFor="edit-type">Bot Type</Label>
        <select
          id="edit-type"
          value={formData.type}
          onChange={(e) => setFormData((prev) => ({ ...prev, type: e.target.value as any }))}
          className="w-full p-2 border border-gray-300 rounded-md"
        >
          <option value="voice">Voice Only</option>
          <option value="chat">Chat Only</option>
          <option value="hybrid">Voice + Chat</option>
        </select>
      </div>

      <div>
        <Label htmlFor="edit-webhookUrl">n8n Webhook URL</Label>
        <Input
          id="edit-webhookUrl"
          value={formData.webhookUrl}
          onChange={(e) => setFormData((prev) => ({ ...prev, webhookUrl: e.target.value }))}
          placeholder="https://your-n8n-instance.com/webhook/..."
          required
        />
      </div>

      <div className="flex items-center space-x-2">
        <Switch
          id="edit-isActive"
          checked={formData.isActive}
          onCheckedChange={(checked) => setFormData((prev) => ({ ...prev, isActive: checked }))}
        />
        <Label htmlFor="edit-isActive">Active</Label>
      </div>

      <div className="flex gap-2 pt-4">
        <Button type="submit" className="flex-1">
          Update Client
        </Button>
      </div>
    </form>
  )
}
