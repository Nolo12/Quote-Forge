type SbdTemplateDefaults = {
  default_undersigned_name?: string | null;
  default_signature_image_path?: string | null;
  missing_value_text?: string | null;
};

type SbdAttachmentOverrides = {
  undersigned_name?: string | null;
  signature_image_path?: string | null;
};

function clean(value?: string | null) {
  return value?.trim() || "";
}

export function sbdMissingValueText(template?: SbdTemplateDefaults | null) {
  return clean(template?.missing_value_text) || "Not available";
}

export function resolveSbdUndersignedName({
  attachment,
  template
}: {
  attachment?: SbdAttachmentOverrides | null;
  template?: SbdTemplateDefaults | null;
}) {
  return clean(template?.default_undersigned_name) || clean(attachment?.undersigned_name) || sbdMissingValueText(template);
}

export function resolveSbdSignaturePath({
  attachment,
  template
}: {
  attachment?: SbdAttachmentOverrides | null;
  template?: SbdTemplateDefaults | null;
}) {
  return clean(template?.default_signature_image_path) || clean(attachment?.signature_image_path);
}

export function currentLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function currentSouthAfricaDateString(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-ZA", {
    timeZone: "Africa/Johannesburg",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}
