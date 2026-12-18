import { vi, describe, it, expect, beforeEach } from "vitest";

const { mockGenerateContent, mockSendMessage, mockStartChat, mockGetModel } = vi.hoisted(() => ({
  mockGenerateContent: vi.fn(),
  mockSendMessage: vi.fn(),
  mockStartChat: vi.fn(),
  mockGetModel: vi.fn(),
}));

vi.mock("@google/generative-ai", () => ({
  GoogleGenerativeAI: vi.fn(function(this: Record<string, unknown>) {
    this.getGenerativeModel = mockGetModel;
  }),
}));

import { categorizeIssue, chatWithGemini } from "./gemini";

beforeEach(() => {
  vi.clearAllMocks();
  mockStartChat.mockReturnValue({ sendMessage: mockSendMessage });
  mockGetModel.mockReturnValue({
    startChat: mockStartChat,
    generateContent: mockGenerateContent,
  });
});

describe("categorizeIssue", () => {
  it("returns category, priority, and summary for a plain JSON response", async () => {
    mockGenerateContent.mockResolvedValue({
      response: { text: () => '{"category":"POTHOLE","priority":2,"summary":"A pothole on the road"}' },
    });

    const result = await categorizeIssue("There is a big pothole on Main Street");

    expect(result).toEqual({
      category: "POTHOLE",
      priority: 2,
      summary: "A pothole on the road",
    });
  });

  it("strips ```json code fences before parsing", async () => {
    mockGenerateContent.mockResolvedValue({
      response: {
        text: () =>
          "```json\n" + '{"category":"STREETLIGHT","priority":1,"summary":"A broken streetlight"}' + "\n```",
      },
    });

    const result = await categorizeIssue("The streetlight is out at Oak Ave");

    expect(result.category).toBe("STREETLIGHT");
    expect(result.priority).toBe(1);
    expect(result.summary).toBe("A broken streetlight");
  });

  it("strips plain ``` code fences before parsing", async () => {
    mockGenerateContent.mockResolvedValue({
      response: { text: () => "```\n" + '{"category":"GRAFFITI","priority":3,"summary":"Graffiti on wall"}' + "\n```" },
    });

    const result = await categorizeIssue("There is graffiti on the wall");
    expect(result.category).toBe("GRAFFITI");
  });

  it("throws a SyntaxError when the response is not valid JSON", async () => {
    mockGenerateContent.mockResolvedValue({
      response: { text: () => "not valid json" },
    });

    await expect(categorizeIssue("anything")).rejects.toThrow(SyntaxError);
  });

  it("propagates network errors from Gemini", async () => {
    mockGenerateContent.mockRejectedValue(new Error("Network error"));

    await expect(categorizeIssue("test")).rejects.toThrow("Network error");
  });

  it("calls generateContent once per invocation", async () => {
    mockGenerateContent.mockResolvedValue({
      response: { text: () => '{"category":"NOISE","priority":1,"summary":"Loud noise"}' },
    });

    await categorizeIssue("loud noise at night");
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
  });
});

describe("chatWithGemini", () => {
  it("returns the text response from the model", async () => {
    mockSendMessage.mockResolvedValue({
      response: { text: () => "Hello! How can I help you today?" },
    });

    const result = await chatWithGemini([], "Hi there");
    expect(result).toBe("Hello! How can I help you today?");
  });

  it("passes user message to sendMessage", async () => {
    mockSendMessage.mockResolvedValue({
      response: { text: () => "The pothole has been reported." },
    });

    await chatWithGemini([], "What is the status of pothole reports?");
    expect(mockSendMessage).toHaveBeenCalledWith("What is the status of pothole reports?");
  });

  it("includes provided history in startChat call", async () => {
    mockSendMessage.mockResolvedValue({
      response: { text: () => "Got it" },
    });

    const history = [
      { role: "user" as const, parts: [{ text: "previous question" }] },
      { role: "model" as const, parts: [{ text: "previous answer" }] },
    ];

    await chatWithGemini(history, "follow up question");

    expect(mockStartChat).toHaveBeenCalledWith(
      expect.objectContaining({
        history: expect.arrayContaining([
          { role: "user", parts: [{ text: "previous question" }] },
          { role: "model", parts: [{ text: "previous answer" }] },
        ]),
      })
    );
  });

  it("propagates errors from the model", async () => {
    mockSendMessage.mockRejectedValue(new Error("Rate limited"));

    await expect(chatWithGemini([], "hello")).rejects.toThrow("Rate limited");
  });
});
