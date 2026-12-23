import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { adminStorage } from "@/lib/firebase-admin";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const form = await req.formData();
  const file = form.get("file") as File | null;
  if (!file) return NextResponse.json({ error: "No file" }, { status: 400 });

  if (!file.type.startsWith("image/")) {
    return NextResponse.json({ error: "Only image files are allowed" }, { status: 400 });
  }
  const MAX_SIZE = 10 * 1024 * 1024; // 10MB, matches the report form's stated limit
  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: "File is too large (max 10MB)" }, { status: 400 });
  }

  const ext = file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "jpg";
  const path = `issues/${session.user.id}/${Date.now()}.${ext}`;
  const bytes = await file.arrayBuffer();

  try {
    const bucket = adminStorage.bucket();
    const fileRef = bucket.file(path);

    await fileRef.save(Buffer.from(bytes), { contentType: file.type });
    await fileRef.makePublic();

    const url = `https://storage.googleapis.com/${bucket.name}/${path}`;
    return NextResponse.json({ url });
  } catch (err) {
    console.error("Photo upload failed:", err);
    return NextResponse.json({ error: "Could not upload the photo. You can still submit without it." }, { status: 502 });
  }
}
