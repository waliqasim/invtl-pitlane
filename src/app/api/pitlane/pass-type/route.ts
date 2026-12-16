// POST { id, type: 'vip' | 'guest' | 'spectator' } → upgrade a guest to VIP (neon blue),
// Special guest (green), or back to a plain spectator pass. Upgrading to Special guest emails
// the person their new green pass, same as the car special-guest flow.
import { NextResponse } from 'next/server';
import { adminDb, currentAdmin, getEventById, type Registration } from '@/lib/registrations/server';
import { sendPassEmail } from '@/lib/registrations/email';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (!(await currentAdmin())) {
    return NextResponse.json({ error: 'Your Pitlane session has expired. Sign in again.' }, { status: 401 });
  }
  const { id, type } = (await req.json().catch(() => ({}))) as { id?: string; type?: string };
  if (!id) return NextResponse.json({ error: 'Missing guest.' }, { status: 400 });
  if (type !== 'vip' && type !== 'spectator' && type !== 'guest') {
    return NextResponse.json({ error: 'Type must be VIP, Special guest or spectator.' }, { status: 400 });
  }

  const { data, error } = await adminDb().from('registrations').update({ pass_type: type }).eq('id', id).select('*').maybeSingle();
  if (error) return NextResponse.json({ error: `Couldn't change the pass: ${error.message}` }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'That pass no longer exists.' }, { status: 404 });

  // Email the new green pass when someone becomes a Special guest
  let emailed = false;
  if (type === 'guest') {
    const reg = data as Registration;
    const ev = await getEventById(reg.event_id);
    if (ev) {
      const mail = await sendPassEmail('confirm', reg, ev);
      emailed = mail.ok;
      if (!mail.ok) console.error(mail.error);
    }
  }

  return NextResponse.json({ ok: true, row: data, emailed });
}
