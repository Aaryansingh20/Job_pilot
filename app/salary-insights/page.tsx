"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Calculator, CheckCircle2 } from "lucide-react";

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

export default function SalaryInsightsPage() {
  const { settings } = useJobPilot();
  const [base, setBase] = React.useState("");
  const [bonusPct, setBonusPct] = React.useState("");
  const [equityAnnual, setEquityAnnual] = React.useState("");
  const [signOn, setSignOn] = React.useState("");

  const baseNum = Number(base) || 0;
  const bonusNum = Number(bonusPct) || 0;
  const equityNum = Number(equityAnnual) || 0;
  const signOnNum = Number(signOn) || 0;

  const bonusAmount = Math.round((baseNum * bonusNum) / 100);
  const recurringTc = baseNum + bonusAmount + equityNum;
  const yearOneTc = recurringTc + signOnNum;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Salary Insights
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground md:text-base">
            Calculate total compensation and evaluate job offers
            {settings.targetRole ? ` for ${settings.targetRole}` : ""}.
          </p>
        </div>
        <Button
          size="default"
          variant="outline"
          nativeButton={false}
          render={<Link href="/applied" />}
        >
          Back to Applied To <ArrowRight />
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="[--card-spacing:--spacing(6)] lg:col-span-2">
          <CardHeader className="gap-1.5">
            <CardTitle className="text-lg">
              Total Compensation Calculator
            </CardTitle>
            <CardDescription className="text-sm leading-relaxed">
              Enter your offer components to calculate recurring and Year-1 total compensation.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="sal-base" className="text-sm font-medium">
                  Base Salary (USD)
                </Label>
                <Input
                  id="sal-base"
                  className="h-10 text-sm"
                  type="number"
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
                  className="h-10 text-sm"
                  type="number"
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
                  className="h-10 text-sm"
                  type="number"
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
                  className="h-10 text-sm"
                  type="number"
                  value={signOn}
                  onChange={(e) => setSignOn(e.target.value)}
                  placeholder="e.g. 15000"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border bg-muted/20 p-5">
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
              <div className="rounded-xl border border-primary/25 bg-primary/5 p-5">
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
              <Badge variant="outline" className="px-3 py-1 text-xs">
                Recurring TC: ${recurringTc.toLocaleString()}
              </Badge>
              <Badge className="px-3 py-1 text-xs">
                Year-1 TC: ${yearOneTc.toLocaleString()}
              </Badge>
            </div>
          </CardFooter>
        </Card>

        <Card className="[--card-spacing:--spacing(6)]">
          <CardHeader className="gap-1.5">
            <CardTitle className="text-lg">Negotiation Checklist</CardTitle>
            <CardDescription className="text-sm">
              Key things to verify before signing
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5 text-sm leading-relaxed text-muted-foreground">
            {[
              "Compare recurring total compensation separately from one-time sign-on.",
              "Ask about equity vesting schedules, cliffs, and refresh grants.",
              "Clarify bonus payout criteria and review timelines.",
              "Track offer deadlines inside Applied To before negotiating.",
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>{item}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
