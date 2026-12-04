// Tickets run on tickets.theinvtl.com. This shows that guest list inside Pitlane so there's
// only one version to keep up to date (filters, check-in, cancel, VIP, reminders, CSV).
export const metadata = { title: "Tickets | Pitlane" };

const TICKETS = "https://tickets.theinvtl.com/pitlane/registrations";

export default function TicketsPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-dim">TICKETS</p>
          <h1 className="text-3xl">Guests &amp; check-in</h1>
          <p className="text-sm text-dim mt-1">
            If this asks you to sign in, use your Pitlane email and password once.
          </p>
        </div>
        <a
          href={TICKETS}
          target="_blank"
          rel="noreferrer"
          className="font-mono text-xs px-3 py-2 border hairline text-dim hover:text-bone"
        >
          Open full screen ↗
        </a>
      </div>
      <iframe
        src={TICKETS}
        title="Tickets dashboard"
        className="w-full border hairline bg-black"
        style={{ height: "calc(100vh - 220px)", minHeight: 640 }}
      />
    </div>
  );
}
