import { useLocation } from "react-router-dom";

// While the Support workspace is layered over a page, the page's location is
// the background location, so global location effects must ignore the overlay.
export default function useEffectiveLocation() {
  const location = useLocation();
  return location.state?.backgroundLocation || location;
}
