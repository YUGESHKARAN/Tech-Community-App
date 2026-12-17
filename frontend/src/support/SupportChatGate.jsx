import PropTypes from "prop-types";
import { SupportChatProvider } from "./chat/SupportChatContext";
import { useSupportMode } from "./supportMode";

// The chat provider stays in the tree (so switching modes at login does not
// remount the whole app), but it is inert unless the mode is "live": no storage
// access, no conversation list, no streaming.
export default function SupportChatGate({ children }) {
  const mode = useSupportMode();
  return <SupportChatProvider enabled={mode === "live"}>{children}</SupportChatProvider>;
}

SupportChatGate.propTypes = {
  children: PropTypes.node.isRequired,
};
