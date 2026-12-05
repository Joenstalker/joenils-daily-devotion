import type { NextRequest } from "next/server";
import { completeOwnerAuthCallback } from "@/lib/auth-callback";

export async function GET(request: NextRequest) {
  return completeOwnerAuthCallback(request, false);
}
