import { useParams } from "react-router-dom";
import EventsShell from "../../components/event/EventsShell";
import EventFormWizard from "../../components/event/manage/EventFormWizard";

export default function ManageEventEditPage() {
  const { eventId } = useParams();
  return (
    <EventsShell>
      <EventFormWizard mode="edit" eventId={eventId} />
    </EventsShell>
  );
}
