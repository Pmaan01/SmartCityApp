import { vi, describe, it, expect, beforeEach } from "vitest";

// Hoist mock refs so they are defined before vi.mock factory runs
const { mockSendMail, mockMessagesCreate } = vi.hoisted(() => ({
  mockSendMail: vi.fn().mockResolvedValue({ messageId: "msg-1" }),
  mockMessagesCreate: vi.fn().mockResolvedValue({ sid: "sms-1" }),
}));

vi.mock("@/lib/prisma");
vi.mock("nodemailer", () => ({
  default: {
    createTransport: vi.fn(() => ({ sendMail: mockSendMail })),
  },
}));
vi.mock("twilio", () => ({
  default: vi.fn(() => ({ messages: { create: mockMessagesCreate } })),
}));

import { prisma } from "@/lib/prisma";
import { notifyStatusChange } from "./notifications";

const mockIssue = {
  id: "issue-1",
  title: "Broken streetlight on Oak Ave",
  reportedBy: {
    id: "user-1",
    name: "Alice",
    email: "alice@example.com",
    phone: null,
    notificationEmail: true,
    notificationSms: false,
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.issue.findUnique).mockResolvedValue(mockIssue as any);
  vi.mocked(prisma.notification.create).mockResolvedValue({ id: "notif-1" } as any);
});

describe("notifyStatusChange", () => {
  it("returns early without creating notifications when issue is not found", async () => {
    vi.mocked(prisma.issue.findUnique).mockResolvedValue(null);

    await notifyStatusChange("nonexistent-id", "IN_PROGRESS");

    expect(prisma.notification.create).not.toHaveBeenCalled();
    expect(mockSendMail).not.toHaveBeenCalled();
  });

  it("always creates an IN_APP notification", async () => {
    await notifyStatusChange("issue-1", "IN_PROGRESS");

    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "user-1",
          issueId: "issue-1",
          channel: "IN_APP",
        }),
      })
    );
  });

  it("creates exactly one notification (IN_APP) when email is disabled", async () => {
    vi.mocked(prisma.issue.findUnique).mockResolvedValue({
      ...mockIssue,
      reportedBy: { ...mockIssue.reportedBy, notificationEmail: false },
    } as any);

    await notifyStatusChange("issue-1", "IN_PROGRESS");

    expect(prisma.notification.create).toHaveBeenCalledTimes(1);
    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ channel: "IN_APP" }) })
    );
    expect(mockSendMail).not.toHaveBeenCalled();
  });

  it("sends email and creates EMAIL notification when notificationEmail is true", async () => {
    await notifyStatusChange("issue-1", "RESOLVED");

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ channel: "EMAIL" }) })
    );
  });

  it("does not send email when user has no email address", async () => {
    vi.mocked(prisma.issue.findUnique).mockResolvedValue({
      ...mockIssue,
      reportedBy: { ...mockIssue.reportedBy, email: null },
    } as any);

    await notifyStatusChange("issue-1", "IN_PROGRESS");

    expect(mockSendMail).not.toHaveBeenCalled();
  });

  it("does not send SMS when user has a phone but notificationSms is false", async () => {
    vi.mocked(prisma.issue.findUnique).mockResolvedValue({
      ...mockIssue,
      reportedBy: { ...mockIssue.reportedBy, phone: "+17780001234", notificationSms: false },
    } as any);

    await notifyStatusChange("issue-1", "IN_PROGRESS");

    expect(mockMessagesCreate).not.toHaveBeenCalled();
  });

  it("does not send SMS when notificationSms is true but phone is null", async () => {
    vi.mocked(prisma.issue.findUnique).mockResolvedValue({
      ...mockIssue,
      reportedBy: { ...mockIssue.reportedBy, phone: null, notificationSms: true },
    } as any);

    await notifyStatusChange("issue-1", "IN_PROGRESS");

    expect(mockMessagesCreate).not.toHaveBeenCalled();
  });

  it("sends SMS and creates SMS notification when phone and notificationSms are set", async () => {
    vi.mocked(prisma.issue.findUnique).mockResolvedValue({
      ...mockIssue,
      reportedBy: {
        ...mockIssue.reportedBy,
        phone: "+17780001234",
        notificationSms: true,
        notificationEmail: false,
      },
    } as any);

    await notifyStatusChange("issue-1", "IN_PROGRESS");

    expect(mockMessagesCreate).toHaveBeenCalledTimes(1);
    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ channel: "SMS" }) })
    );
  });

  it("IN_APP notification is still created when email sending fails", async () => {
    mockSendMail.mockRejectedValueOnce(new Error("SMTP auth failure"));

    await notifyStatusChange("issue-1", "IN_PROGRESS");

    // IN_APP should be created; EMAIL create should NOT be called (sendMail threw)
    expect(prisma.notification.create).toHaveBeenCalledTimes(1);
    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ channel: "IN_APP" }) })
    );
  });

  it("IN_APP notification is still created when SMS sending fails", async () => {
    vi.mocked(prisma.issue.findUnique).mockResolvedValue({
      ...mockIssue,
      reportedBy: {
        ...mockIssue.reportedBy,
        phone: "+17780001234",
        notificationSms: true,
        notificationEmail: false,
      },
    } as any);

    mockMessagesCreate.mockRejectedValueOnce(new Error("Twilio error"));

    await notifyStatusChange("issue-1", "IN_PROGRESS");

    expect(prisma.notification.create).toHaveBeenCalledTimes(1);
    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ channel: "IN_APP" }) })
    );
  });

  it("IN_APP subject contains the issue title", async () => {
    await notifyStatusChange("issue-1", "IN_PROGRESS");

    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          channel: "IN_APP",
          subject: expect.stringContaining("Broken streetlight on Oak Ave"),
        }),
      })
    );
  });

  it("creates both EMAIL and SMS notifications when both are enabled", async () => {
    vi.mocked(prisma.issue.findUnique).mockResolvedValue({
      ...mockIssue,
      reportedBy: {
        ...mockIssue.reportedBy,
        phone: "+17780001234",
        notificationEmail: true,
        notificationSms: true,
      },
    } as any);

    await notifyStatusChange("issue-1", "IN_PROGRESS");

    const channels = vi.mocked(prisma.notification.create).mock.calls.map(
      (call) => (call[0] as any).data.channel
    );
    expect(channels).toContain("IN_APP");
    expect(channels).toContain("EMAIL");
    expect(channels).toContain("SMS");
    expect(channels).toHaveLength(3);
  });
});
