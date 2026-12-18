import { vi, describe, it, expect, beforeEach } from "vitest";
import { testApiHandler } from "next-test-api-route-handler";

const mockAuth = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth", () => ({ auth: mockAuth }));
vi.mock("@/lib/prisma");

import { prisma } from "@/lib/prisma";
import * as handler from "./route";

const SESSION = { user: { id: "user-1", role: "CITIZEN", email: "alice@example.com", name: "Alice", organizationId: "org-1" } };

const COMMENT_STUB = {
  id: "comment-1",
  body: "This is a comment",
  issueId: "issue-1",
  authorId: "user-1",
  createdAt: new Date().toISOString(),
  author: { id: "user-1", name: "Alice", image: null },
};

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.mockResolvedValue(SESSION);
  vi.mocked(prisma.issue.findUnique).mockResolvedValue({ id: "issue-1", organizationId: "org-1" } as any);
});

describe("POST /api/issues/[id]/comments", () => {
  it("returns 401 when not authenticated", async () => {
    mockAuth.mockResolvedValue(null);

    await testApiHandler({
      appHandler: handler,
      params: { id: "issue-1" },
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: "A comment" }),
        });
        expect(res.status).toBe(401);
      },
    });
  });

  it("returns 400 when comment body is empty", async () => {
    await testApiHandler({
      appHandler: handler,
      params: { id: "issue-1" },
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: "" }),
        });
        expect(res.status).toBe(400);
        const data = await res.json();
        expect(data.error).toBe("Comment cannot be empty");
      },
    });
  });

  it("returns 400 when comment body is only whitespace", async () => {
    await testApiHandler({
      appHandler: handler,
      params: { id: "issue-1" },
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: "   " }),
        });
        expect(res.status).toBe(400);
      },
    });
  });

  it("returns 404 when the issue does not exist", async () => {
    vi.mocked(prisma.issue.findUnique).mockResolvedValue(null);

    await testApiHandler({
      appHandler: handler,
      params: { id: "nonexistent" },
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: "A comment" }),
        });
        expect(res.status).toBe(404);
      },
    });
  });

  it("returns 404 when the issue belongs to a different organization", async () => {
    vi.mocked(prisma.issue.findUnique).mockResolvedValue({ id: "issue-1", organizationId: "org-2" } as any);

    await testApiHandler({
      appHandler: handler,
      params: { id: "issue-1" },
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: "A comment" }),
        });
        expect(res.status).toBe(404);
      },
    });
  });

  it("creates the comment and returns 201", async () => {
    vi.mocked(prisma.comment.create).mockResolvedValue(COMMENT_STUB as any);

    await testApiHandler({
      appHandler: handler,
      params: { id: "issue-1" },
      test: async ({ fetch }) => {
        const res = await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: "This is a comment" }),
        });
        expect(res.status).toBe(201);
        const data = await res.json();
        expect(data.body).toBe("This is a comment");
        expect(data.author.name).toBe("Alice");
      },
    });
  });

  it("saves the trimmed comment body", async () => {
    vi.mocked(prisma.comment.create).mockResolvedValue(COMMENT_STUB as any);

    await testApiHandler({
      appHandler: handler,
      params: { id: "issue-1" },
      test: async ({ fetch }) => {
        await fetch({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: "  trimmed comment  " }),
        });
        expect(prisma.comment.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              body: "trimmed comment",
              issueId: "issue-1",
              authorId: "user-1",
            }),
          })
        );
      },
    });
  });
});
