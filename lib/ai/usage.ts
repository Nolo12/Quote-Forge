import "server-only";
import type { AiOperation, AiProvider } from "./types";

type SupabaseWriter = {
  from: (table: "ai_usage_logs") => {
    insert: (value: Record<string, unknown>) => PromiseLike<unknown>;
  };
};

export async function logAiUsage(input: {
  supabase?: SupabaseWriter;
  userId?: string;
  operation: AiOperation;
  provider: AiProvider["name"];
  model?: string;
  successful: boolean;
  inputUnits?: number;
  outputUnits?: number;
  errorCode?: string;
  totalCostUsd?: number;
  providerSessionId?: string;
}) {
  if (!input.supabase || !input.userId) return;

  await input.supabase.from("ai_usage_logs").insert({
    user_id: input.userId,
    operation: input.operation,
    provider: input.provider,
    model: input.model,
    successful: input.successful,
    input_units: input.inputUnits,
    output_units: input.outputUnits,
    error_code: input.errorCode,
    total_cost_usd: input.totalCostUsd,
    provider_session_id: input.providerSessionId
  });
}
