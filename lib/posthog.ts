"use client";

import posthog from "posthog-js";

let initialized = false;

export function initPosthog() {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;

  if (!key || initialized || typeof window === "undefined") {
    return;
  }

  posthog.init(key, {
    api_host: "https://app.posthog.com",
    capture_pageview: false,
    persistence: "localStorage+cookie"
  });

  initialized = true;
}

export function trackEvent(name: string, props?: Record<string, unknown>) {
  if (typeof window === "undefined") {
    return;
  }

  initPosthog();

  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) {
    return;
  }

  posthog.capture(name, props);
}
