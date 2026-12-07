"use client";

import dynamic from "next/dynamic";
import type { StepKey } from "./steps";

function Loading() {
  return <div aria-hidden className="h-48 animate-pulse bg-ink/[0.06] motion-reduce:animate-none" />;
}

const PlatformsStep = dynamic(() => import("./steps/platforms").then((m) => m.PlatformsStep), { loading: Loading });
const ProfileStep = dynamic(() => import("./steps/profile").then((m) => m.ProfileStep), { loading: Loading });
const ScreenshotsStep = dynamic(() => import("./steps/screenshots").then((m) => m.ScreenshotsStep), { loading: Loading });
const AnalyticsStep = dynamic(() => import("./steps/analytics").then((m) => m.AnalyticsStep), { loading: Loading });
const CollaborationsStep = dynamic(() => import("./steps/collaborations").then((m) => m.CollaborationsStep), { loading: Loading });
const PricingStep = dynamic(() => import("./steps/pricing").then((m) => m.PricingStep), { loading: Loading });
const AppearanceStep = dynamic(() => import("./steps/appearance").then((m) => m.AppearanceStep), { loading: Loading });
const PreviewStep = dynamic(() => import("./steps/preview").then((m) => m.PreviewStep), { loading: Loading });
const PublishStep = dynamic(() => import("./steps/publish").then((m) => m.PublishStep), { loading: Loading });
const SaveStep = dynamic(() => import("./steps/save").then((m) => m.SaveStep), { loading: Loading });

export function StepBody({ step }: { step: StepKey }) {
  switch (step) {
    case "platforms":
      return <PlatformsStep />;
    case "profile":
      return <ProfileStep />;
    case "screenshots":
      return <ScreenshotsStep />;
    case "analytics":
      return <AnalyticsStep />;
    case "collaborations":
      return <CollaborationsStep />;
    case "pricing":
      return <PricingStep />;
    case "appearance":
      return <AppearanceStep />;
    case "preview":
      return <PreviewStep />;
    case "publish":
      return <PublishStep />;
    case "save":
      return <SaveStep />;
  }
}
