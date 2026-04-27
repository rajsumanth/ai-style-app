export function trackEvent(name: string, properties?: Record<string, unknown>) {
  console.log("[analytics]", name, properties);

  if (typeof window !== "undefined") {
    void import("@/lib/posthog").then(({ trackEvent: trackPosthogEvent }) => {
      trackPosthogEvent(name, properties);
    });
  }
}

export function track(name: string, properties?: Record<string, unknown>) {
  console.log("[analytics:track]", name, properties);

  if (typeof window !== "undefined") {
    void import("@/lib/posthog").then(({ trackEvent: trackPosthogEvent }) => {
      trackPosthogEvent(name, properties);
    });
  }
}

export function trackServerEvent(name: string, properties?: Record<string, unknown>) {
  console.log("[analytics:server]", name, properties);
}

export function estimateAnalysisCostUsd() {
  return 0.002;
}

export function estimatePreviewCostUsd(count: number) {
  return Number((count * 0.04).toFixed(3));
}
