"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  Circle,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";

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
import { useJobPilot } from "@/lib/job-pilot-store";

const OFFERS_STORAGE_KEY = "job_pilot_salary_offers_v1";
const CHECKLIST_STORAGE_KEY = "job_pilot_salary_checklist_v1";

const GLASS_SURFACE_CLASS =
  "rounded-2xl border border-black/[0.09] bg-white/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_42px_-20px_rgba(11,14,13,0.10)] dark:border-white/[0.08] dark:bg-[#111216] dark:shadow-[0_18px_42px_-20px_rgba(0,0,0,0.65)]";

const GLASS_CARD_STATIC_CLASS =
  "rounded-2xl border border-black/[0.09] bg-white/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_30px_-18px_rgba(11,14,13,0.10)] transition-all duration-200 dark:border-white/[0.08] dark:bg-[#111216] dark:shadow-[0_18px_42px_-20px_rgba(0,0,0,0.65)]";

const GLASS_PILL_BUTTON_CLASS =
  "rounded-full border border-black/[0.09] bg-white/60 text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition-all duration-200 hover:-translate-y-0.5 hover:border-black/[0.18] hover:bg-white/80 dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]";

const PRIMARY_PILL_CLASS =
  "group relative overflow-hidden rounded-full bg-[var(--accent,var(--primary))] text-[var(--accent-ink,var(--primary-foreground))] shadow-[0_0_24px_-6px_color-mix(in_srgb,var(--accent,var(--primary))_60%,transparent)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--accent,var(--primary))] hover:shadow-[0_0_32px_-4px_color-mix(in_srgb,var(--accent,var(--primary))_80%,transparent)]";

const GLASS_INNER_PANEL_CLASS =
  "rounded-2xl border border-black/[0.08] bg-black/[0.025] dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none";

type SavedOffer = {
  id: string;
  label: string;
  base: number;
  bonusPct: number;
  equityAnnual: number;
  signOn: number;
  recurringTc: number;
  yearOneTc: number;
};

const BENCHMARK_PRESETS = [
  { label: "Mid-Level", base: "135000", bonus: "10", equity: "20000", signOn: "10000" },
  { label: "Senior", base: "175000", bonus: "15", equity: "45000", signOn: "25000" },
  { label: "Staff", base: "215000", bonus: "20", equity: "85000", signOn: "40000" },
];

const CHECKLIST_ITEMS = [
  "Compare recurring total compensation separately from one-time sign-on.",
  "Ask about equity vesting schedules, cliffs, and refresh grants.",
  "Clarify bonus payout criteria and review timelines.",
  "Track offer deadlines inside Applied To before negotiating.",
];

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export default function SalaryInsightsPage() {
  const { settings } = useJobPilot();
  const [offerLabel, setOfferLabel] = React.useState("");
  const [base, setBase] = React.useState("");
  const [bonusPct, setBonusPct] = React.useState("");
  const [equityAnnual, setEquityAnnual] = React.useState("");
  const [signOn, setSignOn] = React.useState("");
  const [savedOffers, setSavedOffers] = React.useState<SavedOffer[]>([]);
  const [checkedItems, setCheckedItems] = React.useState<string[]>([]);
  const [savedNotice, setSavedNotice] = React.useState(false);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setSavedOffers(readLocalJson<SavedOffer[]>(OFFERS_STORAGE_KEY, []));
      setCheckedItems(readLocalJson<string[]>(CHECKLIST_STORAGE_KEY, []));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const baseNum = Number(base) || 0;
  const bonusNum = Number(bonusPct) || 0;
  const equityNum = Number(equityAnnual) || 0;
  const signOnNum = Number(signOn) || 0;

  const bonusAmount = Math.round((baseNum * bonusNum) / 100);
  const recurringTc = baseNum + bonusAmount + equityNum;
  const yearOneTc = recurringTc + signOnNum;

  const applyPreset = (preset: (typeof BENCHMARK_PRESETS)[number]) => {
    setOfferLabel(`${preset.label} Benchmark`);
    setBase(preset.base);
    setBonusPct(preset.bonus);
    setEquityAnnual(preset.equity);
    setSignOn(preset.signOn);
  };

  const handleReset = () => {
    setOfferLabel("");
    setBase("");
    setBonusPct("");
    setEquityAnnual("");
    setSignOn("");
  };

  const handleSaveOffer = () => {
    if (baseNum <= 0 && equityNum <= 0) return;
    const entry: SavedOffer = {
      id: `offer-${Date.now()}`,
      label: offerLabel.trim() || `Offer #${savedOffers.length + 1}`,
      base: baseNum,
      bonusPct: bonusNum,
      equityAnnual: equityNum,
      signOn: signOnNum,
      recurringTc,
      yearOneTc,
    };
    const next = [entry, ...savedOffers];
    setSavedOffers(next);
    writeLocalJson(OFFERS_STORAGE_KEY, next);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1600);
  };

  const handleDeleteOffer = (id: string) => {
    const next = savedOffers.filter((o) => o.id !== id);
    setSavedOffers(next);
    writeLocalJson(OFFERS_STORAGE_KEY, next);
  };

  const handleLoadOffer = (offer: SavedOffer) => {
    setOfferLabel(offer.label);
    setBase(String(offer.base));
    setBonusPct(String(offer.bonusPct));
    setEquityAnnual(String(offer.equityAnnual));
    setSignOn(String(offer.signOn));
  };

  const toggleChecklistItem = (item: string) => {
    const next = checkedItems.includes(item)
      ? checkedItems.filter((i) => i !== item)
      : [...checkedItems, item];
    setCheckedItems(next);
    writeLocalJson(CHECKLIST_STORAGE_KEY, next);
  };

  return (
    <div className="flex flex-col gap-6">
      <div
        className={`${GLASS_SURFACE_CLASS} flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6`}
      >
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Salary Insights
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground md:text-base">
            Calculate total compensation, compare offers side-by-side, and prep negotiation
            {settings.targetRole ? ` for ${settings.targetRole}` : ""}.
          </p>
        </div>
        <Button
          variant="outline"
          className={`h-10 px-4 ${GLASS_PILL_BUTTON_CLASS}`}
          nativeButton={false}
          render={<Link href="/applied" />}
        >
          Back to Applied To <ArrowRight className="size-4" />
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className={`[--card-spacing:--spacing(6)] lg:col-span-2 ${GLASS_SURFACE_CLASS}`}>
          <CardHeader className="gap-3">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <CardTitle className="text-lg">
                  Total Compensation Calculator
                </CardTitle>
                <CardDescription className="text-sm leading-relaxed">
                  Enter your offer components or load a benchmark preset.
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                {BENCHMARK_PRESETS.map((preset) => (
                  <Button
                    key={preset.label}
                    type="button"
                    size="sm"
                    variant="outline"
                    className={`h-8 px-3 text-xs ${GLASS_PILL_BUTTON_CLASS}`}
                    onClick={() => applyPreset(preset)}
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="sal-label" className="text-sm font-medium">
                Offer / Company Label
              </Label>
              <Input
                id="sal-label"
                className="h-10 rounded-full border-black/[0.09] bg-white/60 px-4 text-sm dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
                value={offerLabel}
                onChange={(e) => setOfferLabel(e.target.value)}
                placeholder="e.g. Stripe — Senior Frontend"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="sal-base" className="text-sm font-medium">
                  Base Salary (USD)
                </Label>
                <Input
                  id="sal-base"
                  className="h-10 rounded-full border-black/[0.09] bg-white/60 px-4 text-sm dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
                  type="number"
                  min={0}
                  value={base}
                  onChange={(e) => setBase(e.target.value)}
                  placeholder="e.g. 140000"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sal-bonus" className="text-sm font-medium">
                  Target Bonus (%)
                </Label>
                <Input
                  id="sal-bonus"
                  className="h-10 rounded-full border-black/[0.09] bg-white/60 px-4 text-sm dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
                  type="number"
                  min={0}
                  value={bonusPct}
                  onChange={(e) => setBonusPct(e.target.value)}
                  placeholder="e.g. 10"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sal-equity" className="text-sm font-medium">
                  Annual Equity (USD/yr)
                </Label>
                <Input
                  id="sal-equity"
                  className="h-10 rounded-full border-black/[0.09] bg-white/60 px-4 text-sm dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
                  type="number"
                  min={0}
                  value={equityAnnual}
                  onChange={(e) => setEquityAnnual(e.target.value)}
                  placeholder="e.g. 25000"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sal-signon" className="text-sm font-medium">
                  Year-1 Sign-On Bonus (USD)
                </Label>
                <Input
                  id="sal-signon"
                  className="h-10 rounded-full border-black/[0.09] bg-white/60 px-4 text-sm dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
                  type="number"
                  min={0}
                  value={signOn}
                  onChange={(e) => setSignOn(e.target.value)}
                  placeholder="e.g. 15000"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className={`p-5 ${GLASS_INNER_PANEL_CLASS}`}>
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Recurring Annual Compensation
                </div>
                <div className="mt-2 text-3xl font-bold tabular-nums">
                  ${recurringTc.toLocaleString()}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Base + Annual Bonus + Equity
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--accent,var(--primary))]/25 bg-[var(--accent,var(--primary))]/[0.06] p-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Year-1 Total Compensation
                </div>
                <div className="mt-2 text-3xl font-bold tabular-nums">
                  ${yearOneTc.toLocaleString()}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Includes ${signOnNum.toLocaleString()} one-time sign-on
                </p>
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex-wrap justify-between gap-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Calculator className="size-4" />
              Estimated Bonus: ${bonusAmount.toLocaleString()} / yr
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {(base || bonusPct || equityAnnual || signOn || offerLabel) && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className={`h-9 px-3.5 ${GLASS_PILL_BUTTON_CLASS}`}
                  onClick={handleReset}
                >
                  <RotateCcw className="size-3.5" />
                  Reset
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                disabled={baseNum <= 0 && equityNum <= 0}
                className={`h-9 px-4 ${PRIMARY_PILL_CLASS}`}
                onClick={handleSaveOffer}
              >
                {savedNotice ? (
                  <Check className="size-4" />
                ) : (
                  <Plus className="size-4" />
                )}
                {savedNotice ? "Offer Saved!" : "Save Offer to Compare"}
              </Button>
            </div>
          </CardFooter>
        </Card>

        <Card className={`[--card-spacing:--spacing(6)] ${GLASS_SURFACE_CLASS}`}>
          <CardHeader className="gap-1.5">
            <CardTitle className="text-lg">Negotiation Checklist</CardTitle>
            <CardDescription className="text-sm">
              {checkedItems.length}/{CHECKLIST_ITEMS.length} verified before signing
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm leading-relaxed">
            {CHECKLIST_ITEMS.map((item) => {
              const checked = checkedItems.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleChecklistItem(item)}
                  className={`flex w-full items-start gap-2.5 rounded-2xl border p-3 text-left transition-colors ${
                    checked
                      ? "border-emerald-500/30 bg-emerald-500/[0.06] text-foreground"
                      : "border-black/[0.08] bg-black/[0.02] text-muted-foreground hover:text-foreground dark:border-white/[0.08] dark:bg-[#171920] dark:shadow-none dark:hover:border-white/[0.18] dark:hover:bg-[#1e212b]"
                  }`}
                >
                  {checked ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                  ) : (
                    <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  )}
                  <span className={checked ? "line-through opacity-75" : ""}>
                    {item}
                  </span>
                </button>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {savedOffers.length > 0 && (
        <div className="space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Saved Offers Comparison ({savedOffers.length})
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {savedOffers.map((offer) => (
              <Card
                key={offer.id}
                className={`[--card-spacing:--spacing(5)] ${GLASS_CARD_STATIC_CLASS}`}
              >
                <CardHeader className="gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base font-semibold">
                      {offer.label}
                    </CardTitle>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      className="rounded-full"
                      aria-label="Delete saved offer"
                      onClick={() => handleDeleteOffer(offer.id)}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                  <CardDescription className="text-xs">
                    Base ${offer.base.toLocaleString()} · {offer.bonusPct}% bonus · ${offer.equityAnnual.toLocaleString()} equity
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  <Badge variant="outline" className="rounded-full">
                    Recurring ${offer.recurringTc.toLocaleString()}
                  </Badge>
                  <Badge className="rounded-full">
                    Yr-1 ${offer.yearOneTc.toLocaleString()}
                  </Badge>
                </CardContent>
                <CardFooter>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className={`h-8 w-full px-3 text-xs ${GLASS_PILL_BUTTON_CLASS}`}
                    onClick={() => handleLoadOffer(offer)}
                  >
                    Load into Calculator
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
