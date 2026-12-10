import { useEffect } from "react";
import useEffectiveLocation from "../utils/useEffectiveLocation";

const ScrollTop = () => {
  const { pathname } = useEffectiveLocation();

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant", // change to "smooth" if you want animation
    });
  }, [pathname]);

  return null;
};

export default ScrollTop;
