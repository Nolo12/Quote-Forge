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
  return clean(attachment?.undersigned_name) || clean(template?.default_undersigned_name) || sbdMissingValueText(template);
}

export function resolveSbdSignaturePath({
  attachment,
  template
}: {
  attachment?: SbdAttachmentOverrides | null;
  template?: SbdTemplateDefaults | null;
}) {
  return clean(attachment?.signature_image_path) || clean(template?.default_signature_image_path);
}

export function currentLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
