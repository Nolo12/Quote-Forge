import "server-only";
import { getServerEnv } from "@/lib/env";

type LetterheadSender = {
  company_name?: string | null;
  email?: string | null;
  email_from_name?: string | null;
  email_from_address?: string | null;
  email_reply_to?: string | null;
};

function clean(value?: string | null) {
  return value?.trim() ?? "";
}

function emailDomain(address: string) {
  return address.split("@")[1]?.toLowerCase() ?? "";
}

function verifiedDomains() {
  return new Set(
    (getServerEnv().RESEND_VERIFIED_DOMAINS ?? "")
      .split(",")
      .map((domain) => domain.trim().toLowerCase())
      .filter(Boolean)
  );
}

function formatFrom(name: string, address: string) {
  const safeName = name.replace(/[<>"]/g, "").trim();
  return safeName ? `${safeName} <${address}>` : address;
}

export function resolveLetterheadEmailSender(letterhead?: LetterheadSender | null) {
  const address = clean(letterhead?.email_from_address) || clean(letterhead?.email);
  if (!address) {
    throw new Error("Add a sender email address to the selected letterhead before sending.");
  }

  const allowedDomains = verifiedDomains();
  const domain = emailDomain(address);
  if (!domain || !allowedDomains.has(domain)) {
    throw new Error(`Verify ${domain || "the selected sender domain"} in Resend and add it to RESEND_VERIFIED_DOMAINS before sending.`);
  }

  return {
    from: formatFrom(clean(letterhead?.email_from_name) || clean(letterhead?.company_name), address),
    replyTo: clean(letterhead?.email_reply_to) || address,
    address
  };
}
