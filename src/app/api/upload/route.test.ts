// @vitest-environment node
import { vi, describe, it, expect, beforeEach } from "vitest";
import { testApiHandler } from "next-test-api-route-handler";

const mockAuth = vi.hoisted(() => vi.fn());
const mockSave = vi.hoisted(() => vi.fn());
const mockMakePublic = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ auth: mockAuth }));
vi.mock("@/lib/firebase-admin", () => ({
  adminStorage: {
    bucket: vi.fn(() => ({
      name: "test-bucket",
      file: vi.fn(() => ({ save: mockSave, makePublic: mockMakePublic })),
    })),
  },
}));

import * as handler from "./route";

const SESSION = { user: { id: "user-1", role: "CITIZEN", email: "alice@example.com" } };

function makeFormData(file: File | null) {
  const form = new FormData();
  if (file) form.set("file", file);
  return form;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.mockResolvedValue(SESSION);
  mockSave.mockResolvedValue(undefined);
  mockMakePublic.mockResolvedValue(undefined);
});

describe("POST /api/upload", () => {
  it("returns 401 when not authenticated", async () => {
    mockAuth.mockResolvedValue(null);

    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const file = new File(["data"], "photo.jpg", { type: "image/jpeg" });
        const res = await fetch({ method: "POST", body: makeFormData(file) });
        expect(res.status).toBe(401);
      },
    });
  });

  it("returns 400 when no file is provided", async () => {
    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: "POST", body: makeFormData(null) });
        expect(res.status).toBe(400);
      },
    });
  });

  it("rejects a non-image file", async () => {
    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const file = new File(["#!/bin/sh"], "evil.sh", { type: "application/x-sh" });
        const res = await fetch({ method: "POST", body: makeFormData(file) });
        expect(res.status).toBe(400);
        const data = await res.json();
        expect(data.error).toMatch(/only image files/i);
      },
    });
  });

  it("rejects a file over 10MB", async () => {
    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const big = new Uint8Array(10 * 1024 * 1024 + 1);
        const file = new File([big], "huge.jpg", { type: "image/jpeg" });
        const res = await fetch({ method: "POST", body: makeFormData(file) });
        expect(res.status).toBe(400);
        const data = await res.json();
        expect(data.error).toMatch(/too large/i);
      },
    });
  });

  it("sanitizes a filename extension containing path/special characters", async () => {
    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const file = new File(["data"], "../../etc/passwd.jpg#x", { type: "image/jpeg" });
        const res = await fetch({ method: "POST", body: makeFormData(file) });
        expect(res.status).toBe(200);
        const data = await res.json();
        // extension is sanitized to alphanumeric only, and the path is built server-side
        // from userId + timestamp, never from the raw filename
        expect(data.url).toMatch(/^https:\/\/storage\.googleapis\.com\/test-bucket\/issues\/user-1\/\d+\.jpgx$/);
      },
    });
  });

  it("uploads a valid image and returns its public url", async () => {
    await testApiHandler({
      appHandler: handler,
      test: async ({ fetch }) => {
        const file = new File(["data"], "photo.png", { type: "image/png" });
        const res = await fetch({ method: "POST", body: makeFormData(file) });
        expect(res.status).toBe(200);
        const data = await res.json();
        expect(data.url).toMatch(/^https:\/\/storage\.googleapis\.com\/test-bucket\/issues\/user-1\/\d+\.png$/);
        expect(mockSave).toHaveBeenCalled();
        expect(mockMakePublic).toHaveBeenCalled();
      },
    });
  });
});
