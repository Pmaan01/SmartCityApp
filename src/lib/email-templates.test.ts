import { describe, it, expect } from "vitest";
import { statusChangeEmail, welcomeEmail } from "./email-templates";

const BASE = {
  userName: "Alice",
  issueTitle: "Big pothole on Main St",
  issueId: "issue-123",
  newStatus: "IN_PROGRESS",
  appUrl: "http://localhost:3000",
};

describe("statusChangeEmail", () => {
  it("returns an object with subject and html", () => {
    const result = statusChangeEmail(BASE);
    expect(result).toHaveProperty("subject");
    expect(result).toHaveProperty("html");
  });

  it("subject contains the issue title for non-resolved status", () => {
    const { subject } = statusChangeEmail(BASE);
    expect(subject).toContain("Big pothole on Main St");
    expect(subject).toContain("In Progress");
  });

  it("subject starts with ✅ Resolved when status is RESOLVED", () => {
    const { subject } = statusChangeEmail({ ...BASE, newStatus: "RESOLVED" });
    expect(subject).toMatch(/^✅ Resolved:/);
    expect(subject).toContain("Big pothole on Main St");
  });

  it("html contains the status label", () => {
    const { html } = statusChangeEmail(BASE);
    expect(html).toContain("In Progress");
  });

  it("html contains a link to the issue", () => {
    const { html } = statusChangeEmail(BASE);
    expect(html).toContain("http://localhost:3000/issues/issue-123");
  });

  it("html contains resolution copy when status is RESOLVED", () => {
    const { html } = statusChangeEmail({ ...BASE, newStatus: "RESOLVED" });
    expect(html).toContain("Great news");
  });

  it("html contains in-progress copy for non-resolved status", () => {
    const { html } = statusChangeEmail(BASE);
    expect(html).toContain("actively working");
  });

  it("html contains the user name in a greeting", () => {
    const { html } = statusChangeEmail(BASE);
    expect(html).toContain("Alice");
  });

  it("uses a readable label for unknown statuses by replacing underscores", () => {
    const { subject } = statusChangeEmail({ ...BASE, newStatus: "SOME_UNKNOWN_STATUS" });
    expect(subject).toContain("SOME UNKNOWN STATUS");
  });
});

describe("welcomeEmail", () => {
  it("returns an object with subject and html", () => {
    const result = welcomeEmail({ userName: "Bob", appUrl: "http://localhost:3000" });
    expect(result).toHaveProperty("subject");
    expect(result).toHaveProperty("html");
  });

  it("subject contains Welcome to SmartCity", () => {
    const { subject } = welcomeEmail({ userName: "Bob", appUrl: "http://localhost:3000" });
    expect(subject).toContain("Welcome to SmartCity");
  });

  it("html contains the user name", () => {
    const { html } = welcomeEmail({ userName: "Bob", appUrl: "http://localhost:3000" });
    expect(html).toContain("Bob");
  });

  it("html contains a link to /report", () => {
    const { html } = welcomeEmail({ userName: "Bob", appUrl: "http://localhost:3000" });
    expect(html).toContain("http://localhost:3000/report");
  });

  it("html contains all four feature list items", () => {
    const { html } = welcomeEmail({ userName: "Bob", appUrl: "http://localhost:3000" });
    expect(html).toContain("Report Issues");
    expect(html).toContain("Track Progress");
    expect(html).toContain("City Map");
    expect(html).toContain("AI Assistant");
  });
});
