import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveLetterheadEmailSender } from "@/lib/email/sender";

describe("letterhead email sender", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses the selected letterhead sender when its domain is verified", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    vi.stubEnv("RESEND_VERIFIED_DOMAINS", "thabitha.co.za,bakwa.co.za");

    const sender = resolveLetterheadEmailSender({
      company_name: "Thabitha Business Solutions",
      email_from_name: "Thabitha Quotes",
      email_from_address: "quotes@thabitha.co.za",
      email_reply_to: "admin@thabitha.co.za"
    });

    expect(sender.from).toBe("Thabitha Quotes <quotes@thabitha.co.za>");
    expect(sender.replyTo).toBe("admin@thabitha.co.za");
  });

  it("blocks unverified sender domains", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    vi.stubEnv("RESEND_VERIFIED_DOMAINS", "thabitha.co.za");

    expect(() =>
      resolveLetterheadEmailSender({
        company_name: "Bakwa Solutions",
        email_from_address: "quotes@bakwa.co.za"
      })
    ).toThrow("Verify bakwa.co.za in Resend");
  });
});
