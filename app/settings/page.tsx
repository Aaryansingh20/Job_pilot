"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Monitor, Moon, RefreshCw, Save, ShieldCheck, Sun } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  AI_PROVIDERS,
  getDefaultModelForProvider,
  getProviderConfig,
} from "@/lib/ai-providers";
import { useJobPilot } from "@/lib/job-pilot-store";
import { ACCENT_THEMES, type ThemeMode } from "@/lib/themes";
import type { ProviderId } from "@/types/job-pilot";

export default function SettingsPage() {
  const { settings, updateSettings, health, refreshHealth, setWorkspaceDraft } =
    useJobPilot();

  const [name, setName] = React.useState(settings.name);
  const [email, setEmail] = React.useState(settings.email);
  const [targetRole, setTargetRole] = React.useState(settings.targetRole);
  const [apiBaseUrl, setApiBaseUrl] = React.useState(settings.apiBaseUrl);
  const [defaultResumeText, setDefaultResumeText] = React.useState(
    settings.defaultResumeText
  );
  const [saved, setSaved] = React.useState(false);

  const activeProviderConfig = getProviderConfig(settings.defaultProvider);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      name,
      email,
      targetRole,
      apiBaseUrl,
      defaultResumeText,
    });
    setWorkspaceDraft((prev) => ({
      ...prev,
      resumeText: defaultResumeText || prev.resumeText,
    }));
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  const handleSelectDefaultProvider = (providerId: ProviderId) => {
    const defaultModel = getDefaultModelForProvider(providerId);
    updateSettings({
      defaultProvider: providerId,
      defaultModel,
      defaultGeminiModel: defaultModel,
    });
    setWorkspaceDraft((prev) => ({
      ...prev,
      provider: providerId,
      geminiModel: defaultModel,
    }));
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Choose between Gemini &amp; Groq free-tier models, customize your theme colors, and save your default resume.
          </p>
        </div>
        <Button variant="outline" nativeButton={false} render={<Link href="/jobs" />}>
          Back to Find Jobs
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <form onSubmit={handleSave}>
            <CardHeader>
              <CardTitle>AI Models &amp; Profile</CardTitle>
              <CardDescription>
                Select your default free-tier AI provider and model. Protected by built-in rate &amp; token caps.
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-5 pt-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="set-name">Full Name</Label>
                  <Input
                    id="set-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-email">Email</Label>
                  <Input
                    id="set-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="set-role">Target Role</Label>
                  <Input
                    id="set-role"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="e.g. Frontend Engineer"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-api">Scraper Backend URL (Later)</Label>
                  <Input
                    id="set-api"
                    value={apiBaseUrl}
                    onChange={(e) => setApiBaseUrl(e.target.value)}
                    placeholder="http://127.0.0.1:8080"
                  />
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <Label>Default AI Provider</Label>
                <div className="flex flex-wrap gap-2">
                  {AI_PROVIDERS.map((prov) => (
                    <Button
                      key={prov.id}
                      type="button"
                      size="sm"
                      variant={
                        settings.defaultProvider === prov.id
                          ? "default"
                          : "outline"
                      }
                      onClick={() => handleSelectDefaultProvider(prov.id)}
                    >
                      {prov.name}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Default Free Model ({activeProviderConfig.name})</Label>
                <div className="flex flex-wrap gap-2">
                  {activeProviderConfig.models.map((model) => (
                    <Button
                      key={model.id}
                      type="button"
                      size="sm"
                      variant={
                        (settings.defaultModel || settings.defaultGeminiModel) ===
                        model.id
                          ? "default"
                          : "outline"
                      }
                      onClick={() => {
                        updateSettings({
                          defaultModel: model.id,
                          defaultGeminiModel: model.id,
                        });
                        setWorkspaceDraft((prev) => ({
                          ...prev,
                          geminiModel: model.id,
                        }));
                      }}
                    >
                      {model.label} ({model.tier})
                    </Button>
                  ))}
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border bg-muted/25 p-3.5 text-xs text-muted-foreground">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                <div>
                  <span className="font-semibold text-foreground">
                    Free-Tier Usage Limits Active:
                  </span>{" "}
                  Capped at 10 requests/minute, 80 requests/day, 2,500 output tokens max, and 8 MB max PDF uploads to prevent unexpected charges.
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-resume">Default Resume Text</Label>
                <Textarea
                  id="set-resume"
                  rows={6}
                  className="font-mono text-xs leading-relaxed"
                  value={defaultResumeText}
                  onChange={(e) => setDefaultResumeText(e.target.value)}
                  placeholder="Paste your default resume text here to pre-fill Find Jobs..."
                />
              </div>
            </CardContent>

            <CardFooter className="mt-4 justify-between">
              <span className="text-xs text-muted-foreground">
                Saved locally to browser storage.
              </span>
              <Button type="submit">
                {saved ? <Check /> : <Save />}
                {saved ? "Saved!" : "Save Settings"}
              </Button>
            </CardFooter>
          </form>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Status &amp; Appearance</CardTitle>
            <CardDescription>
              AI status and multi-shade color themes
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 rounded-xl border p-3">
              <div>
                <div className="text-sm font-medium">Active AI</div>
                <p className="text-xs text-muted-foreground">
                  {activeProviderConfig.name} ·{" "}
                  {settings.defaultModel || settings.defaultGeminiModel}
                </p>
              </div>
              <Badge>Free Tier</Badge>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border p-3">
              <div>
                <div className="text-sm font-medium">Scraper Backend</div>
                <p className="text-xs text-muted-foreground">{health.message}</p>
              </div>
              <Badge
                variant={health.status === "online" ? "default" : "secondary"}
              >
                {health.status}
              </Badge>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refreshHealth()}
            >
              <RefreshCw />
              Check Backend /health
            </Button>

            <Separator />

            <div className="space-y-2">
              <div className="text-sm font-medium">Theme Mode</div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "light", label: "Light", icon: Sun },
                    { id: "dark", label: "Dark", icon: Moon },
                    { id: "system", label: "System", icon: Monitor },
                  ] as { id: ThemeMode; label: string; icon: typeof Sun }[]
                ).map((m) => {
                  const Icon = m.icon;
                  const active =
                    (settings.themeMode ||
                      (settings.darkMode ? "dark" : "light")) === m.id;
                  return (
                    <Button
                      key={m.id}
                      type="button"
                      size="sm"
                      variant={active ? "default" : "outline"}
                      onClick={() =>
                        updateSettings({
                          themeMode: m.id,
                          darkMode: m.id === "dark",
                        })
                      }
                    >
                      <Icon />
                      {m.label}
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Color Theme</span>
                <span className="text-xs text-muted-foreground">
                  {
                    (
                      ACCENT_THEMES.find(
                        (t) => t.id === (settings.accentColor || "indigo")
                      ) ?? ACCENT_THEMES[0]
                    ).label
                  }
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {ACCENT_THEMES.map((theme) => {
                  const active = (settings.accentColor || "indigo") === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      title={theme.label}
                      aria-label={theme.label}
                      onClick={() => updateSettings({ accentColor: theme.id })}
                      className={`flex size-8 items-center justify-center rounded-full transition-all duration-200 hover:scale-110 ${
                        active
                          ? "ring-2 ring-foreground ring-offset-2 ring-offset-card"
                          : "opacity-85 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: theme.swatchHex }}
                    >
                      {active && (
                        <Check className="size-3.5 stroke-[2.5] text-white drop-shadow" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
