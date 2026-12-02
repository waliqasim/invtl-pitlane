// Spectator & car passes for every show: check-in, VIP, capacity, reminders, CSV.
import RegistrationsManager from "@/components/pitlane/RegistrationsManager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tickets | Pitlane" };

export default function TicketsPage() {
  return <RegistrationsManager />;
}
