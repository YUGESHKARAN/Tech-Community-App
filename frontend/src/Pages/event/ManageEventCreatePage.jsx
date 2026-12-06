import EventsShell from "../../components/event/EventsShell";
import EventFormWizard from "../../components/event/manage/EventFormWizard";

export default function ManageEventCreatePage() {
  return (
    <EventsShell>
      <EventFormWizard mode="create" />
    </EventsShell>
  );
}
