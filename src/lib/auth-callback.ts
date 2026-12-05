import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function completeOwnerAuthCallback(request: NextRequest, recovery: boolean) {
  const errorPath = recovery ? "/admin/reset-password" : "/admin/login?auth_error=google";
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL(errorPath, request.url));

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.redirect(new URL(errorPath, request.url));

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL(errorPath, request.url));

  const { data: isOwner, error: ownerError } = await supabase.rpc("is_site_owner");
  if (ownerError || isOwner !== true) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/admin/login?auth_error=unauthorized", request.url));
  }

  const destination = recovery ? "/admin/reset-password" : "/admin";
  const response = NextResponse.redirect(new URL(destination, request.url));
  if (recovery) {
    response.cookies.set("jdd-password-recovery", "1", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 10 * 60,
    });
  }
  return response;
}
