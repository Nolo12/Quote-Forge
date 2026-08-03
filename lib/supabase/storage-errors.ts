type StorageErrorLike = {
  message?: string;
  error?: string;
  statusCode?: string | number;
};

export function isMissingStorageBucket(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const candidate = error as StorageErrorLike;
  const text = `${candidate.message ?? ""} ${candidate.error ?? ""} ${candidate.statusCode ?? ""}`.toLowerCase();
  return text.includes("bucket not found") || text.includes("bucket_not_found") || text.includes("404");
}

export function missingBucketMessage(bucketName: string, migrationName: string) {
  return `Supabase storage bucket "${bucketName}" is missing. Apply migration ${migrationName}, or create the private "${bucketName}" bucket in Supabase Storage, then try again.`;
}
