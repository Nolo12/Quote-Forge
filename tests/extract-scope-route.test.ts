// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

const extractScopeMock = vi.fn();
const extractScopeDocumentMock = vi.fn();
const uploadMock = vi.fn();

let mockUser: { id: string } | null = { id: "user-1" };
let templateExists = true;

vi.mock("@/lib/ai", () => ({
  extractScope: extractScopeMock,
  extractScopeDocument: extractScopeDocumentMock
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: mockUser } })
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            single: async () => ({ data: templateExists ? { id: "template-1" } : null })
          })
        })
      })
    }),
    storage: {
      from: () => ({
        upload: uploadMock
      })
    }
  })
}));

describe("extract scope route", () => {
  beforeEach(() => {
    mockUser = { id: "user-1" };
    templateExists = true;
    extractScopeMock.mockReset();
    extractScopeDocumentMock.mockReset();
    uploadMock.mockReset();
    uploadMock.mockResolvedValue({ error: null });
  });

  it("rejects unauthenticated users", async () => {
    mockUser = null;
    const { POST } = await import("@/app/api/ai/extract-scope/route");

    const response = await POST(new Request("http://test.local/api/ai/extract-scope", { method: "POST" }));

    expect(response.status).toBe(401);
  });

  it("rejects missing scope input", async () => {
    const { POST } = await import("@/app/api/ai/extract-scope/route");
    const formData = new FormData();
    formData.set("templateId", "template-1");

    const response = await POST(new Request("http://test.local/api/ai/extract-scope", { method: "POST", body: formData }));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toContain("Upload a PDF scope or paste scope text");
  });

  it("rejects non-PDF uploads", async () => {
    const { POST } = await import("@/app/api/ai/extract-scope/route");
    const formData = new FormData();
    formData.set("templateId", "template-1");
    formData.set("scopeFile", new File(["hello"], "scope.txt", { type: "text/plain" }));

    const response = await POST(new Request("http://test.local/api/ai/extract-scope", { method: "POST", body: formData }));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toContain("PDF");
  });

  it("accepts pasted text extraction", async () => {
    extractScopeMock.mockResolvedValue({
      provider: "gemini",
      data: {
        client_name: "Client",
        items: [{ description: "Work", quantity: 1, unit: "each" }]
      }
    });
    const { POST } = await import("@/app/api/ai/extract-scope/route");
    const formData = new FormData();
    formData.set("templateId", "template-1");
    formData.set("scopeText", "Client needs work");

    const response = await POST(new Request("http://test.local/api/ai/extract-scope", { method: "POST", body: formData }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(extractScopeMock).toHaveBeenCalledWith({ content: "Client needs work" }, expect.objectContaining({ userId: "user-1" }));
    expect(body.reviewRequired).toBe(true);
  });

  it("uploads and extracts PDF scopes with Gemini document understanding", async () => {
    extractScopeDocumentMock.mockResolvedValue({
      provider: "gemini",
      data: {
        rfq_number: "RFQ-123",
        items: [{ description: "PDF work", quantity: 2, unit: "each" }]
      }
    });
    const { POST } = await import("@/app/api/ai/extract-scope/route");
    const formData = new FormData();
    formData.set("templateId", "template-1");
    formData.set("scopeText", "Editable notes stay in the form");
    formData.set("scopeFile", new Blob(["%PDF-1.4"], { type: "application/pdf" }), "scope.pdf");

    const response = await POST(new Request("http://test.local/api/ai/extract-scope", { method: "POST", body: formData }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(uploadMock).toHaveBeenCalledOnce();
    expect(extractScopeMock).not.toHaveBeenCalled();
    expect(extractScopeDocumentMock).toHaveBeenCalledWith(expect.objectContaining({ mimeType: "application/pdf" }), expect.objectContaining({ userId: "user-1" }));
    expect(body.rfqFilePath).toMatch(/^user-1\/rfq\/.+\.pdf$/);
    expect(body.reviewRequired).toBe(true);
  });
});
