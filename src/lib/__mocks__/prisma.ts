import { vi } from "vitest";

export const prisma = {
  issue: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
    groupBy: vi.fn(),
  },
  user: {
    findUnique: vi.fn(),
    update: vi.fn(),
    upsert: vi.fn(),
  },
  notification: {
    findMany: vi.fn(),
    create: vi.fn(),
    count: vi.fn(),
    updateMany: vi.fn(),
  },
  comment: {
    create: vi.fn(),
  },
  session: {
    create: vi.fn(),
  },
  organization: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
};
