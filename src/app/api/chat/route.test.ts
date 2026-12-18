import { vi, describe, it, expect, beforeEach } from "vitest";
import { testApiHandler } from "next-test-api-route-handler";

const mockAuth = vi.hoisted(() => vi.fn());
const mockChatWithGemini = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ auth: mockAuth }));
vi.mock("@/lib/gemini", () => ({ chatWithGemini: mockChatWithGemini }));

import * as handler from "./route";

const SESSION = { user: { id: "user-1", role: "CITIZEN", email: "alice@example.com" } };

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.mockResolvedValue(SESSION);
});

describe("POST /api/chat", () => {
  it("returns 401 when not authenticated", async () => {
    mockAuth.mockResolvedValue(null);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: "hi" }),
        });
        expect(res.status).toBe(401);
      },
    });
  });

  it("returns 400 when the message is empty", async () => {
    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: "   " }),
        });
        expect(res.status).toBe(400);
      },
    });
  });

  it("returns the model's reply on success", async () => {
    mockChatWithGemini.mockResolvedValue("Hello! How can I help?");

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: "hi", history: [] }),
        });
        expect(res.status).toBe(200);
        const data = await res.json();
        expect(data.reply).toBe("Hello! How can I help?");
        expect(mockChatWithGemini).toHaveBeenCalledWith([], "hi");
      },
    });
  });

  it("returns a friendly 429 when Gemini itself rate-limits", async () => {
    mockChatWithGemini.mockRejectedValue({ status: 429 });

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: "hi" }),
        });
        expect(res.status).toBe(429);
      },
    });
  });

  it("returns 500 on an unexpected Gemini error", async () => {
    mockChatWithGemini.mockRejectedValue(new Error("boom"));

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: "hi" }),
        });
        expect(res.status).toBe(500);
      },
    });
  });

  it("returns 429 once the per-user rate limit is exceeded", async () => {
    // Use a fresh user id so this test's bucket isn't polluted by earlier calls in this file.
    mockAuth.mockResolvedValue({ user: { id: "rate-limit-test-user", role: "CITIZEN", email: "x@example.com" } });
    mockChatWithGemini.mockResolvedValue("ok");

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        for (let i = 0; i < 20; i++) {
          const res = await fetch({
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: `msg ${i}` }),
          });
          expect(res.status).toBe(200);
        }
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: "one too many" }),
        });
        expect(res.status).toBe(429);
      },
    });
  });
});
