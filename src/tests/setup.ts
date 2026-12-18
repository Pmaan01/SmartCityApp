import "@testing-library/jest-dom";
import { vi } from "vitest";

// Prevent Firebase Admin SDK from crashing — it calls initializeApp() at import
// time using env vars that don't exist in test
vi.mock("@/lib/firebase-admin", () => ({
  adminDb: {
    ref: vi.fn(() => ({
      set: vi.fn().mockResolvedValue(undefined),
      on: vi.fn(),
      off: vi.fn(),
    })),
  },
  adminStorage: {
    bucket: vi.fn(() => ({ file: vi.fn() })),
  },
}));

// Prevent Firebase client SDK from crashing
vi.mock("@/lib/firebase", () => ({
  db: {},
  storage: {},
  app: {},
}));
