import { describe, expect, it } from "vitest";
import { isMissingStorageBucket, missingBucketMessage } from "@/lib/supabase/storage-errors";

describe("Supabase storage error helpers", () => {
  it("recognizes bucket not found errors", () => {
    expect(isMissingStorageBucket({ message: "Bucket not found", statusCode: "404" })).toBe(true);
    expect(isMissingStorageBucket({ error: "bucket_not_found" })).toBe(true);
  });

  it("builds a non-secret setup message", () => {
    expect(missingBucketMessage("rfq-documents", "0001_initial_schema.sql")).toBe(
      'Supabase storage bucket "rfq-documents" is missing. Apply migration 0001_initial_schema.sql, or create the private "rfq-documents" bucket in Supabase Storage, then try again.'
    );
  });
});
