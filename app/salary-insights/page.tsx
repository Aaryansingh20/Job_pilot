"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Calculator } from "lucide-react";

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
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Salary Insights
          </h1>
          <p className="text-sm text-muted-foreground">
            Calculate total compensation and evaluate job offers
            {settings.targetRole ? ` for ${settings.targetRole}` : ""}.
          </p>
        </div>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/applied" />}
        >
          Back to Applied To <ArrowRight />
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Total Compensation Calculator</CardTitle>
            <CardDescription>
              Enter your offer components to calculate recurring and Year-1 total compensation.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sal-base">Base Salary (USD)</Label>
              <Input
                id="sal-base"
                type="number"
                value={base}
                onChange={(e) => setBase(e.target.value)}
                placeholder="e.g. 140000"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sal-bonus">Target Bonus (%)</Label>
              <Input
                id="sal-bonus"
                type="number"
                value={bonusPct}
                onChange={(e) => setBonusPct(e.target.value)}
                placeholder="e.g. 10"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sal-equity">Annual Equity (USD/yr)</Label>
              <Input
                id="sal-equity"
                type="number"
                value={equityAnnual}
                onChange={(e) => setEquityAnnual(e.target.value)}
                placeholder="e.g. 25000"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sal-signon">Year-1 Sign-On Bonus (USD)</Label>
              <Input
                id="sal-signon"
                type="number"
                value={signOn}
                onChange={(e) => setSignOn(e.target.value)}
                placeholder="e.g. 15000"
              />
            </div>
          </CardContent>
          <CardFooter className="flex-wrap justify-between gap-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Calculator className="size-4" />
              Bonus: ${bonusAmount.toLocaleString()} / yr
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="outline">
                Recurring TC: ${recurringTc.toLocaleString()}
              </Badge>
              <Badge>Year-1 TC: ${yearOneTc.toLocaleString()}</Badge>
            </div>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Negotiation Checklist</CardTitle>
            <CardDescription>Key things to verify before signing</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm text-muted-foreground">
            <p>• Compare recurring total compensation separately from one-time sign-on.</p>
            <p>• Ask about equity vesting schedules, cliffs, and refresh grants.</p>
            <p>• Clarify bonus payout criteria and review timelines.</p>
            <p>• Track offer deadlines inside Applied To before negotiating.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
