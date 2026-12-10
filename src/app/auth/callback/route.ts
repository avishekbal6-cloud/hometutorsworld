import { NextResponse, type NextRequest } from "next/server";
import { createClient, safeNext, siteUrl, supabaseConfigured } from "@/lib/supabase/server";

// Landing point for email confirmation, password reset and Google sign-in links.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNext(request.nextUrl.searchParams.get("next"));

  if (code && supabaseConfigured()) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${siteUrl()}${next}`);
  }
  return NextResponse.redirect(`${siteUrl()}/login?error=1`);
}
