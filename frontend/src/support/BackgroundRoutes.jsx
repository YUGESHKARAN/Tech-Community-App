import PropTypes from "prop-types";
import { Route, Routes, useLocation } from "react-router-dom";
import ProtectedRoute from "../ProtectedRoutes";
import SupportWorkspace from "./SupportWorkspace";

// Renders the app routes against the background location when the Support
// workspace is open as an overlay, so the page behind stays mounted.
export default function BackgroundRoutes({ children }) {
  const location = useLocation();
  const background = location.state?.backgroundLocation;

  return (
    <>
      <Routes location={background || location}>{children}</Routes>
      {background && (
        <Routes>
          <Route path="/support" element={<ProtectedRoute element={<SupportWorkspace />} />} />
        </Routes>
      )}
    </>
  );
}

BackgroundRoutes.propTypes = {
  children: PropTypes.node,
};
