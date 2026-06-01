"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAppStore } from "@/store/useAppStore";
import { Settings2 } from "lucide-react";

type KeyStatus = { configured: boolean; masked: string | null };
type TestResult = { ok: boolean; message: string; model: string | null };
type HubspotTestResult =
  | { ok: true; portalId: number; accountType: string; timeZone: string }
  | { ok: false; status: number; error: string };

export default function SettingsPage() {
  const { settings, updateSettings, loadSettings } = useAppStore();
  const [keyStatus, setKeyStatus] = useState<KeyStatus | null>(null);
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [testing, setTesting] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [hubspotResult, setHubspotResult] = useState<HubspotTestResult | null>(null);
  const [hubspotTesting, setHubspotTesting] = useState(false);

  useEffect(() => {
    loadSettings();
    fetchKeyStatus();
  }, [loadSettings]);

  async function fetchKeyStatus() {
    try {
      const res = await fetch("/api/key-status");
      const data = await res.json();
      setKeyStatus(data);
    } catch {
      setKeyStatus({ configured: false, masked: null });
    }
  }

  async function handleTestConnection() {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/test-connection", { method: "POST" });
      const data = await res.json();
      setTestResult(data);
    } catch {
      setTestResult({ ok: false, message: "Network error — is the dev server running?", model: null });
    } finally {
      setTesting(false);
    }
  }

  async function handleHubspotTest() {
    setHubspotTesting(true);
    setHubspotResult(null);
    try {
      const res = await fetch("/api/hubspot/test");
      const data = await res.json() as HubspotTestResult;
      setHubspotResult(data);
    } catch {
      setHubspotResult({ ok: false, status: 0, error: "Network error — is the dev server running?" });
    } finally {
      setHubspotTesting(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-10 space-y-6">
      <div className="flex items-start gap-4 mb-8">
        <div className="flex-shrink-0 w-14 h-14 rounded-xl bg-orange-100 flex items-center justify-center">
          <Settings2 size={28} className="text-orange-600" />
        </div>
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-[#1A1A1A]">
            Wire the agent to your{' '}
            <span className="font-serif italic text-orange-500">stack</span>.
          </h1>
          <p className="text-sm text-[#8A8A8A] mt-1">
            Configure your API key, defaults, and model preferences.
          </p>
        </div>
      </div>

      {/* AI Core Status */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">SAP AI Core Credentials</CardTitle>
          <CardDescription>
            Add all{" "}
            <code className="text-xs bg-zinc-100 px-1 py-0.5 rounded">AICORE_*</code>{" "}
            variables to{" "}
            <code className="text-xs bg-zinc-100 px-1 py-0.5 rounded">.env.local</code>{" "}
            before starting the server. Credentials are never shown or stored in the browser.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            {keyStatus === null ? (
              <span className="text-sm text-zinc-400">Checking…</span>
            ) : keyStatus.configured ? (
              <>
                <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
                  Configured
                </Badge>
                <span className="text-sm text-zinc-500">{keyStatus.masked}</span>
              </>
            ) : (
              <>
                <Badge variant="destructive">Not configured</Badge>
                <span className="text-sm text-zinc-500">
                  Add{" "}
                  <code className="text-xs bg-zinc-100 px-1 py-0.5 rounded">
                    AICORE_*
                  </code>{" "}
                  variables to{" "}
                  <code className="text-xs bg-zinc-100 px-1 py-0.5 rounded">.env.local</code>{" "}
                  and restart the server.
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={handleTestConnection}
              disabled={testing || keyStatus?.configured === false}
            >
              {testing ? "Testing…" : "Test Connection"}
            </Button>
            {testResult && (
              <span
                className={`text-sm ${testResult.ok ? "text-green-700" : "text-red-600"}`}
              >
                {testResult.ok ? "✓" : "✗"} {testResult.message}
              </span>
            )}
          </div>

          {testResult && !testResult.ok && (
            <Alert variant="destructive">
              <AlertDescription>
                Connection failed. Check that all{" "}
                <code className="text-xs bg-red-50 px-1 py-0.5 rounded">AICORE_*</code>{" "}
                variables are set correctly in{" "}
                <code className="text-xs bg-red-50 px-1 py-0.5 rounded">.env.local</code>{" "}
                and the server was restarted after you added them.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* HubSpot Integration */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">HubSpot Integration</CardTitle>
          <CardDescription>
            Verify the agent can connect to HubSpot using your Service Key token.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            <Button
              size="sm"
              className="bg-orange-500 hover:bg-orange-600 text-white"
              onClick={handleHubspotTest}
              disabled={hubspotTesting}
            >
              {hubspotTesting ? "Testing…" : "Test HubSpot Connection"}
            </Button>
          </div>

          {hubspotResult && hubspotResult.ok && (
            <div className="rounded-md bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-800 space-y-0.5">
              <p className="font-semibold">✓ Connected to HubSpot</p>
              <p>Portal: {hubspotResult.portalId}</p>
              <p>Account: {hubspotResult.accountType}</p>
              <p>Timezone: {hubspotResult.timeZone}</p>
            </div>
          )}

          {hubspotResult && !hubspotResult.ok && (
            <div className="rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 space-y-0.5">
              <p className="font-semibold">✗ Connection failed</p>
              <p>Error: {hubspotResult.error}</p>
              <p className="text-red-600 text-xs mt-1">
                Hint: Check that HUBSPOT_ACCESS_TOKEN is set in .env.local and you&apos;ve restarted the dev server.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Advanced */}
      <Card>
        <CardHeader
          className="cursor-pointer select-none"
          onClick={() => setShowAdvanced((p) => !p)}
        >
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Advanced</CardTitle>
            <span className="text-zinc-400 text-sm">{showAdvanced ? "▲" : "▼"}</span>
          </div>
          <CardDescription>
            Model, token, and temperature settings. Leave defaults unless you know
            what you&apos;re changing.
          </CardDescription>
        </CardHeader>
        {showAdvanced && (
          <CardContent className="space-y-4">
            <Separator />
            <div className="space-y-1.5">
              <Label htmlFor="model">Model</Label>
              <Select
                value={settings.model}
                onValueChange={(v) => updateSettings({ model: v })}
              >
                <SelectTrigger id="model">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="anthropic--claude-4.5-sonnet">anthropic--claude-4.5-sonnet (default)</SelectItem>
                  <SelectItem value="anthropic--claude-4.6-sonnet">anthropic--claude-4.6-sonnet</SelectItem>
                  <SelectItem value="anthropic--claude-4.5-haiku">anthropic--claude-4.5-haiku (faster)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="maxTokens">Max Tokens</Label>
                <Input
                  id="maxTokens"
                  type="number"
                  min={1000}
                  max={16000}
                  value={settings.maxTokens}
                  onChange={(e) =>
                    updateSettings({ maxTokens: parseInt(e.target.value, 10) || 8000 })
                  }
                />
                <p className="text-xs text-zinc-400">Default 8000, max 16000</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="temperature">Temperature</Label>
                <Input
                  id="temperature"
                  type="number"
                  min={0}
                  max={1}
                  step={0.1}
                  value={settings.temperature}
                  onChange={(e) =>
                    updateSettings({ temperature: parseFloat(e.target.value) || 0.7 })
                  }
                />
                <p className="text-xs text-zinc-400">Default 0.7, range 0–1</p>
              </div>
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
