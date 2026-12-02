import Image from "next/image";
import type { EventRow as EventRowType } from "@/lib/types";

const TICKETS_URL = "https://tickets.theinvtl.com";

function formatDate(iso: string) {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

export default function EventRow({
  event,
  index,
}: {
  event: EventRowType;
  index: number;
}) {
  // registration_open and slug come from the tickets setup in Supabase
  const e = event as EventRowType & {
    id?: string;
    slug?: string | null;
    registration_open?: boolean | null;
  };
  const ticketsOpen = !!e.registration_open && e.event_status !== "past";
  const ticketsHref = `${TICKETS_URL}/${encodeURIComponent(e.slug || e.id || "")}`;

  return (
    <article className="group grid grid-cols-1 md:grid-cols-[260px_1fr] border hairline bg-panel overflow-hidden transition-[border-color,transform] duration-300 hover:border-bone hover:-translate-y-1">
      <div className="relative aspect-[4/3] overflow-hidden">
        {event.image_url ? (
          <Image
            src={event.image_url}
            alt={event.title}
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full bg-ink" />
        )}
        <span className="absolute top-3 left-3 font-mono text-[11px] text-bone bg-ink/55 px-2 py-1">
          {String(index + 1).padStart(2, "0")}
        </span>
        {event.event_status === "past" && (
          <span className="absolute top-3 right-3 font-mono text-[11px] text-dim bg-ink/55 px-2 py-1">
            PAST
          </span>
        )}
        {ticketsOpen && (
          <span className="absolute top-3 right-3 font-mono text-[11px] text-ink bg-bone px-2 py-1">
            FREE ENTRY
          </span>
        )}
      </div>

      <div className="p-6 md:p-7 flex flex-col justify-center gap-2.5">
        <h3 className="font-display text-2xl tracking-tightest">
          {event.title}
        </h3>
        {event.description && (
          <p className="text-dim leading-relaxed">{event.description}</p>
        )}
        <dl className="mt-1 flex flex-wrap gap-x-5 gap-y-2 font-mono text-xs text-dim">
          <div className="flex gap-2">
            <dt>DATE</dt>
            <dd className="text-bone">{formatDate(event.event_date)}</dd>
          </div>
          {event.event_time && (
            <div className="flex gap-2">
              <dt>TIME</dt>
              <dd className="text-bone">{event.event_time}</dd>
            </div>
          )}
          {event.location && (
            <div className="flex gap-2">
              <dt>LOCATION</dt>
              <dd className="text-bone">{event.location}</dd>
            </div>
          )}
        </dl>

        {ticketsOpen && (
          <a
            href={ticketsHref}
            className="mt-3 inline-flex w-fit items-center gap-2 bg-bone px-5 py-3 font-mono text-xs font-semibold tracking-[0.16em] text-ink transition-opacity hover:opacity-85"
          >
            GET TICKETS →
          </a>
        )}
      </div>
    </article>
  );
}
