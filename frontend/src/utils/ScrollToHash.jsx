// ScrollToHash.jsx
import { useEffect } from "react";
import useEffectiveLocation from "./useEffectiveLocation";

export default function ScrollToHash() {
  const { hash } = useEffectiveLocation();

  useEffect(() => {
    if (!hash) return;

    const id = hash.substring(1);

    const timer = setTimeout(() => {
      const element = document.getElementById(id);

      if (element) {
        element.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [hash]);

  return null;
}