import { useEffect, useState } from "react";
import { eventsApi } from "../../api/eventsApi";

/**
 * Loads the events list for the browse page.
 * Returns { events, loading, error }.
 */
export default function useEventsBrowse() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const list = await eventsApi.getEvents();
        if (!cancelled) setEvents(list);
      } catch (err) {
        if (!cancelled) {
          setError(err?.response?.data?.message || "Could not load events. Please try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  return { events, loading, error };
}