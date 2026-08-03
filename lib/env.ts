import "server-only";
import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1)
});

const serverEnvSchema = publicEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_VISION_MODEL: z.string().min(1).optional(),
  GEMINI_TEXT_MODEL: z.string().min(1).optional(),
  GEMINI_SEARCH_MODEL: z.string().min(1).optional(),
  GROQ_API_KEY: z.string().min(1).optional(),
  GROQ_TEXT_MODEL: z.string().min(1).optional(),
  OPENROUTER_API_KEY: z.string().min(1).optional(),
  OPENROUTER_MODEL: z.string().min(1).default("openai/gpt-oss-20b"),
  OPENAI_API_KEY: z.string().min(1).optional(),
  OPENAI_TEXT_MODEL: z.string().min(1).default("gpt-5-mini"),
  BROWSER_USE_API_KEY: z.string().min(1).optional(),
  BROWSER_USE_MODEL: z.string().min(1).default("bu-mini"),
  BROWSER_USE_MAX_COST_USD: z.string().min(1).default("0.10"),
  BROWSER_USE_PROXY_COUNTRY: z.string().min(2).default("za"),
  AI_SETTINGS_ENCRYPTION_KEY: z.string().min(16).optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().email().optional(),
  RESEND_VERIFIED_DOMAINS: z.string().optional()
});

export function getPublicEnv() {
  const parsed = publicEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Missing public configuration: ${parsed.error.issues.map((issue) => issue.path.join(".")).join(", ")}`);
  }
  return parsed.data;
}

export function getServerEnv() {
  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid server configuration: ${parsed.error.issues.map((issue) => issue.path.join(".")).join(", ")}`);
  }
  return parsed.data;
}

export function requireServerEnv<K extends keyof ReturnType<typeof getServerEnv>>(key: K) {
  const value = getServerEnv()[key];
  if (!value) {
    throw new Error(`Missing required server configuration: ${String(key)}`);
  }
  return value;
}
