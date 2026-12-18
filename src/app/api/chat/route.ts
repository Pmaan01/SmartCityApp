import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { chatWithGemini } from "@/lib/gemini";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { ok, retryAfterSeconds } = rateLimit(`chat:${session.user.id}`, 20, 60_000);
  if (!ok) {
    return NextResponse.json(
      { error: "You're sending messages too quickly. Please slow down." },
      { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
    );
  }

  const { message, history } = await req.json();

  if (!message?.trim()) {
    return NextResponse.json({ error: "Message required" }, { status: 400 });
  }

  try {
    const reply = await chatWithGemini(history ?? [], message);
    return NextResponse.json({ reply });
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status;
    if (status === 429) {
      return NextResponse.json(
        { error: "I'm getting too many requests right now. Please wait a moment and try again." },
        { status: 429 }
      );
    }
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
