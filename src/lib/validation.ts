import { z } from "zod";

export const createIssueSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  description: z.string().trim().min(10, "Description must be at least 10 characters").max(2000),
  category: z.enum([
    "POTHOLE", "STREETLIGHT", "GRAFFITI", "GARBAGE", "FLOODING",
    "TRAFFIC_SIGNAL", "SIDEWALK", "PARK", "NOISE", "OTHER",
  ]).optional(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  address: z.string().trim().max(300).optional().nullable(),
  photoUrl: z.string().url().optional().nullable().or(z.literal("")),
});

export const updateIssueSchema = z.object({
  status: z.enum(["SUBMITTED", "IN_REVIEW", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED"]).optional(),
  assignedToId: z.string().nullable().optional(),
  priority: z.number().int().min(1).max(3).optional(),
});

export const createCommentSchema = z.object({
  body: z.string().trim().min(1, "Comment cannot be empty").max(1000),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().max(100).optional().nullable(),
  phone: z.string().trim().max(20).optional().nullable(),
  notificationEmail: z.boolean().optional(),
  notificationSms: z.boolean().optional(),
});

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
});

export const joinOrganizationSchema = z.object({
  inviteCode: z.string().trim().min(1, "Invite code is required").max(100),
});

export function formatZodError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid request";
}
