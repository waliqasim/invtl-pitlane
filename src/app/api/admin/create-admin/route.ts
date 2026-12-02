import { NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  // 1. Confirm the caller is signed in AND already an admin.
  const supabase = createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const { data: callerAdminRow } = await supabase
    .from("admins")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (!callerAdminRow) {
    return NextResponse.json({ error: "Not an admin." }, { status: 403 });
  }

  // 2. Read the new admin's details.
  const { email, password } = await request.json();
  if (!email || !password || String(password).length < 8) {
    return NextResponse.json(
      { error: "Email and an 8+ character password are required." },
      { status: 400 }
    );
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    return NextResponse.json(
      {
        error:
          "SUPABASE_SERVICE_ROLE_KEY is not set on the server. Add it in your environment variables.",
      },
      { status: 500 }
    );
  }

  // 3. Use the service-role key (server-only, never sent to the browser)
  // to create the new login.
  const admin = createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    serviceKey
  );

  const { data: created, error: createError } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

  if (createError || !created.user) {
    return NextResponse.json(
      { error: createError?.message ?? "Could not create the user." },
      { status: 400 }
    );
  }

  // 4. Grant them admin access (never protected — only the original owner is).
  const { error: insertError } = await admin.from("admins").insert({
    id: created.user.id,
    email,
    protected: false,
  });

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
