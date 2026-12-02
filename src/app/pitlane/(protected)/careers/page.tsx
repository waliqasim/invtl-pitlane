// Careers lives on careers.theinvtl.com (applications and resumes are stored there).
// This shows that dashboard inside Pitlane so it sits in the sidebar like Tickets.
export const metadata = { title: "Careers | Pitlane" };

const CAREERS = "https://careers.theinvtl.com/pitlane/careers";

export default function CareersPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-dim">CAREERS</p>
          <h1 className="text-3xl">Applications &amp; careers page</h1>
          <p className="text-sm text-dim mt-1">
            If this asks you to sign in, use your Pitlane email and password once.
          </p>
        </div>
        <a
          href={CAREERS}
          target="_blank"
          rel="noreferrer"
          className="font-mono text-xs px-3 py-2 border hairline text-dim hover:text-bone"
        >
          Open full screen ↗
        </a>
      </div>
      <iframe
        src={CAREERS}
        title="Careers dashboard"
        className="w-full border hairline bg-black"
        style={{ height: "calc(100vh - 220px)", minHeight: 640 }}
      />
    </div>
  );
}
