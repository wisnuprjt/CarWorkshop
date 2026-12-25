"use client";

import { useRouter } from "next/navigation";
import { useLiveRefresh } from "@/lib/api/use-live-refresh";

/** Re-renders the surrounding server component periodically so its counts and lists stay current. */
export function LivePageRefresh() {
  const router = useRouter();
  useLiveRefresh(() => router.refresh());
  return null;
}
