"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function getString(formData: FormData, key: string) {
  return String(formData.get(key) ?? "");
}

function safeNextPath(value: string) {
  return value.startsWith("/") && !value.startsWith("//") ? value : "/app/dashboard";
}

function requestOrigin() {
  const origin = headers().get("origin");
  return origin ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}

export async function signIn(formData: FormData) {
  const supabase = await createClient();
  const next = safeNextPath(getString(formData, "next"));
  const { error } = await supabase.auth.signInWithPassword({
    email: getString(formData, "email"),
    password: getString(formData, "password")
  });
  if (error) {
    redirect(`/login?next=${encodeURIComponent(next)}&error=${encodeURIComponent(error.message)}`);
  }
  redirect(next);
}

export async function register(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: getString(formData, "email"),
    password: getString(formData, "password"),
    options: {
      data: {
        full_name: getString(formData, "full_name")
      }
    }
  });
  if (error) {
    redirect(`/register?error=${encodeURIComponent(error.message)}`);
  }
  redirect("/login?message=Check your email to verify your account.");
}

export async function resetPassword(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(getString(formData, "email"), {
    redirectTo: `${requestOrigin()}/auth/callback?next=/reset-password`
  });
  if (error) {
    redirect(`/forgot-password?error=${encodeURIComponent(error.message)}`);
  }
  redirect("/login?message=Password reset email sent.");
}

export async function updatePassword(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: getString(formData, "password") });
  if (error) {
    redirect(`/reset-password?error=${encodeURIComponent(error.message)}`);
  }
  redirect("/app/dashboard");
}

export async function signInWithGoogle(formData: FormData) {
  const supabase = await createClient();
  const next = safeNextPath(getString(formData, "next"));
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${requestOrigin()}/auth/callback?next=${encodeURIComponent(next)}`
    }
  });
  if (error || !data.url) {
    redirect(`/login?next=${encodeURIComponent(next)}&error=${encodeURIComponent(error?.message ?? "Could not start Google sign-in.")}`);
  }
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
