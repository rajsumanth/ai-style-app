"use client";

import { useEffect } from "react";
import { initPosthog } from "@/lib/posthog";

export function PosthogInit() {
  useEffect(() => {
    initPosthog();
  }, []);

  return null;
}
