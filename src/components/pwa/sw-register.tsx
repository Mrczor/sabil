"use client";

import { useEffect } from "react";

/**
 * Registers the service worker built by Serwist (out/sw.js). Only in production
 * builds: during `pnpm dev` there is no sw.js and caching would hide code changes.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      !("serviceWorker" in navigator)
    )
      return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // No service worker: the site still works, just not offline.
    });
  }, []);
  return null;
}
