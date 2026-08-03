import { describe, expect, it } from "vitest";
import { currentLocalDateString, currentSouthAfricaDateString, resolveSbdSignaturePath, resolveSbdUndersignedName, sbdMissingValueText } from "@/lib/sbd/defaults";

describe("SBD company defaults", () => {
  it("resolves undersigned name from template default before old quote values", () => {
    const template = { default_undersigned_name: "Template Signatory", missing_value_text: "Not available" };

    expect(resolveSbdUndersignedName({ attachment: { undersigned_name: "Quote Signatory" }, template })).toBe("Template Signatory");
    expect(resolveSbdUndersignedName({ attachment: { undersigned_name: " " }, template })).toBe("Template Signatory");
  });

  it("uses configured missing text or Not available when no name exists", () => {
    expect(resolveSbdUndersignedName({ attachment: null, template: { missing_value_text: "Unavailable" } })).toBe("Unavailable");
    expect(resolveSbdUndersignedName({ attachment: null, template: null })).toBe("Not available");
    expect(sbdMissingValueText({ missing_value_text: "" })).toBe("Not available");
  });

  it("resolves signature paths from template default before old quote values", () => {
    const template = { default_signature_image_path: "user/signatures/company.png" };

    expect(resolveSbdSignaturePath({ attachment: { signature_image_path: "user/signatures/quote.png" }, template })).toBe("user/signatures/company.png");
    expect(resolveSbdSignaturePath({ attachment: { signature_image_path: " " }, template })).toBe("user/signatures/company.png");
  });

  it("formats current local dates for SBD defaults", () => {
    expect(currentLocalDateString(new Date(2026, 7, 3))).toBe("2026-08-03");
    expect(currentSouthAfricaDateString(new Date("2026-08-03T22:30:00.000Z"))).toBe("2026-08-04");
  });
});
