import { useEffect, useState } from "react";
import { apiError, eventsApi } from "../../api/eventsApi";

const MOCK_VIEWER = { isOrganizer: true, canJudge: true };

export default function useEventsViewer() {
  const [viewer, setViewer] = useState({
    ...MOCK_VIEWER,
    role: null,
    impersonating: false,
    loading: true,
    error: null,
  });

  useEffect(() => {
    let active = true;
    eventsApi.getViewerRole()
      .then(({ role, impersonating }) => {
        if (active) {
          setViewer((current) => ({
            ...current,
            role,
            impersonating: Boolean(impersonating),
            loading: false,
            error: null,
          }));
        }
      })
      .catch((err) => {
        if (active) {
          setViewer((current) => ({
            ...current,
            role: null,
            impersonating: false,
            loading: false,
            error: apiError(err),
          }));
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return viewer;
}