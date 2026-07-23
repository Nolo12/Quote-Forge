import { describe, expect, it } from "vitest";
import { buildDocumentEmailDraft } from "@/lib/email/draft";

describe("document email draft", () => {
  it("uses the professional quotation template with RFQ and letterhead signature", () => {
    const draft = buildDocumentEmailDraft(
      {
        document_type: "quotation",
        document_number: "QUO-001",
        client_email: "client@example.com",
        client_name: "Client Co",
        rfq_number: "RFQ-44",
        letterhead_templates: {
          company_name: "Mapula Trading",
          phone: "012 345 6789",
          email: "quotes@mapula.test"
        }
      },
      { full_name: "Donnie", email: "donnie@example.com" }
    );

    expect(draft.recipient).toBe("client@example.com");
    expect(draft.subject).toBe("Quotation QUO-001 - RFQ RFQ-44");
    expect(draft.body).toContain("Good day,");
    expect(draft.body).toContain("under reference RFQ-44.");
    expect(draft.body).toContain("The quotation has been prepared in accordance with the scope and specifications provided.");
    expect(draft.body).toContain("Donnie\nMapula Trading\n012 345 6789\nquotes@mapula.test");
    expect(draft.body).not.toContain("[Position]");
  });

  it("keeps recipient editable when the document has no client email", () => {
    const draft = buildDocumentEmailDraft(
      {
        document_type: "quotation",
        document_number: "QUO-002",
        client_name: "Client Co",
        letterhead_templates: { company_name: "Mapula Trading" }
      },
      null
    );

    expect(draft.recipient).toBe("");
    expect(draft.body).toContain("under reference Client Co.");
  });
});
