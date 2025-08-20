"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { AlertCircle, CheckCircle, Loader2 } from "lucide-react"

interface Client {
  id: string
  name: string
  webhookUrl: string
}

interface WebhookDebuggerProps {
  client: Client
}

export default function WebhookDebugger({ client }: WebhookDebuggerProps) {
  const [isTesting, setIsTesting] = useState(false)
  const [testResult, setTestResult] = useState<any>(null)
  const [customPayload, setCustomPayload] = useState(`{
  "message": "Hello from frontend",
  "clientId": "${client.id}",
  "timestamp": "${new Date().toISOString()}",
  "action": "test"
}`)
  const [isLoading, setIsLoading] = useState(false)

  const testWebhook = async () => {
    setIsTesting(true)
    setTestResult(null)
    setIsLoading(true)

    try {
      let payload
      try {
        payload = JSON.parse(customPayload)
      } catch (e) {
        throw new Error("Invalid JSON payload")
      }

      console.log("Testing webhook:", client.webhookUrl)
      console.log("Payload:", payload)

      const startTime = Date.now()
      const response = await fetch(client.webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      })
      const endTime = Date.now()

      const responseText = await response.text()
      let responseData
      try {
        responseData = JSON.parse(responseText)
      } catch (e) {
        responseData = responseText
      }

      setTestResult({
        success: response.ok,
        status: response.status,
        statusText: response.statusText,
        headers: Object.fromEntries(response.headers.entries()),
        data: responseData,
        responseTime: endTime - startTime,
        url: client.webhookUrl,
      })
    } catch (error) {
      setTestResult({
        success: false,
        error: error.message,
        url: client.webhookUrl,
      })
    } finally {
      setIsTesting(false)
      setIsLoading(false)
    }
  }

  const testWithAudioFile = async () => {
    setIsTesting(true)
    setTestResult(null)
    setIsLoading(true)

    try {
      // Create a simple test audio file (silence)
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)()
      const buffer = audioContext.createBuffer(1, 44100, 44100) // 1 second of silence

      // Convert to WAV blob (simplified)
      const testBlob = new Blob(["test audio data"], { type: "audio/wav" })

      const formData = new FormData()
      formData.append("audio", testBlob, "test.wav")
      formData.append("clientId", client.id)
      formData.append("timestamp", new Date().toISOString())
      formData.append("action", "test_audio")

      console.log("Testing webhook with audio file:", client.webhookUrl)

      const startTime = Date.now()
      const response = await fetch(client.webhookUrl, {
        method: "POST",
        body: formData,
      })
      const endTime = Date.now()

      const responseText = await response.text()
      let responseData
      try {
        responseData = JSON.parse(responseText)
      } catch (e) {
        responseData = responseText
      }

      setTestResult({
        success: response.ok,
        status: response.status,
        statusText: response.statusText,
        headers: Object.fromEntries(response.headers.entries()),
        data: responseData,
        responseTime: endTime - startTime,
        url: client.webhookUrl,
        testType: "audio_file",
      })
    } catch (error) {
      setTestResult({
        success: false,
        error: error.message,
        url: client.webhookUrl,
        testType: "audio_file",
      })
    } finally {
      setIsTesting(false)
      setIsLoading(false)
    }
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertCircle className="w-5 h-5" />
          Webhook Debugger
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <label className="text-sm font-medium">Webhook URL:</label>
          <p className="text-sm text-gray-600 break-all bg-gray-50 p-2 rounded">{client.webhookUrl}</p>
        </div>

        <div>
          <label className="text-sm font-medium">Test Payload:</label>
          <Textarea
            value={customPayload}
            onChange={(e) => setCustomPayload(e.target.value)}
            rows={8}
            className="font-mono text-sm"
          />
        </div>

        <Button onClick={testWebhook} disabled={isTesting || isLoading} className="w-full">
          {isLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
          Test Webhook
        </Button>

        <Button
          onClick={testWithAudioFile}
          disabled={isTesting || isLoading}
          className="w-full bg-transparent"
          variant="outline"
        >
          {isLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
          Test with Audio File
        </Button>

        {testResult && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              {testResult.success ? (
                <CheckCircle className="w-5 h-5 text-green-600" />
              ) : (
                <AlertCircle className="w-5 h-5 text-red-600" />
              )}
              <Badge variant={testResult.success ? "default" : "destructive"}>
                {testResult.success ? "Success" : "Failed"}
              </Badge>
              {testResult.responseTime && <Badge variant="outline">{testResult.responseTime}ms</Badge>}
            </div>

            {testResult.status && (
              <div>
                <strong>Status:</strong> {testResult.status} {testResult.statusText}
              </div>
            )}

            {testResult.error && (
              <div className="text-red-600">
                <strong>Error:</strong> {testResult.error}
              </div>
            )}

            {testResult.headers && (
              <div>
                <strong>Response Headers:</strong>
                <pre className="text-xs bg-gray-50 p-2 rounded mt-1 overflow-auto">
                  {JSON.stringify(testResult.headers, null, 2)}
                </pre>
              </div>
            )}

            {testResult.data && (
              <div>
                <strong>Response Data:</strong>
                <pre className="text-xs bg-gray-50 p-2 rounded mt-1 overflow-auto">
                  {typeof testResult.data === "string" ? testResult.data : JSON.stringify(testResult.data, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
