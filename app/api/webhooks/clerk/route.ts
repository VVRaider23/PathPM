/**
 * POST /api/webhooks/clerk
 *
 * Handles Clerk webhook events to keep our users table in sync.
 * Listens for: user.created, user.updated, user.deleted
 *
 * Setup in Clerk dashboard:
 *   Webhooks → Add endpoint → https://yourdomain.com/api/webhooks/clerk
 *   Subscribe to: user.created, user.updated, user.deleted
 *   Copy the signing secret to CLERK_WEBHOOK_SECRET in .env.local
 */
import { NextRequest, NextResponse } from "next/server";
import { Webhook } from "svix";
import { createServerClient } from "@/lib/supabase";

interface ClerkUserEvent {
  type: "user.created" | "user.updated" | "user.deleted";
  data: {
    id: string;
    first_name: string | null;
    last_name: string | null;
    email_addresses: Array<{ email_address: string; id: string }>;
    primary_email_address_id: string;
  };
}

export async function POST(req: NextRequest) {
  const secret = process.env.CLERK_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });
  }

  // Verify the webhook signature using svix
  const svix_id = req.headers.get("svix-id");
  const svix_timestamp = req.headers.get("svix-timestamp");
  const svix_signature = req.headers.get("svix-signature");

  if (!svix_id || !svix_timestamp || !svix_signature) {
    return NextResponse.json({ error: "Missing svix headers" }, { status: 400 });
  }

  const body = await req.text();

  let event: ClerkUserEvent;
  try {
    const wh = new Webhook(secret);
    event = wh.verify(body, {
      "svix-id": svix_id,
      "svix-timestamp": svix_timestamp,
      "svix-signature": svix_signature,
    }) as ClerkUserEvent;
  } catch {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  const supabase = createServerClient();

  const { type, data } = event;

  // Resolve primary email
  const primaryEmail = data.email_addresses.find(
    (e) => e.id === data.primary_email_address_id
  )?.email_address;

  const fullName = [data.first_name, data.last_name].filter(Boolean).join(" ") || null;

  if (type === "user.created") {
    if (!primaryEmail) {
      return NextResponse.json({ error: "No email address" }, { status: 400 });
    }

    const { error } = await supabase.from("users").upsert(
      { clerk_id: data.id, email: primaryEmail, name: fullName, onboarding_complete: false },
      { onConflict: "clerk_id" }
    );

    if (error) {
      console.error("user.created webhook error:", error);
      return NextResponse.json({ error: "DB insert failed" }, { status: 500 });
    }
  }

  if (type === "user.updated") {
    const updates: Record<string, string | null> = {};
    if (fullName !== undefined) updates.name = fullName;
    if (primaryEmail) updates.email = primaryEmail;

    if (Object.keys(updates).length > 0) {
      await supabase.from("users").update(updates).eq("clerk_id", data.id);
    }
  }

  if (type === "user.deleted") {
    // CASCADE on roadmaps/assessments handles cleanup
    await supabase.from("users").delete().eq("clerk_id", data.id);
  }

  return NextResponse.json({ received: true });
}
