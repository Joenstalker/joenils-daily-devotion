"use client";

import { useEffect } from "react";
import { showError, showInfo } from "@/lib/notifications";

export function NoticeOnLoad({ message, tone = "error" }: { message: string | null; tone?: "error" | "info" }) {
  useEffect(() => {
    if (!message) return;
    if (tone === "info") showInfo(message);
    else showError(message);
  }, [message, tone]);
  return null;
}
