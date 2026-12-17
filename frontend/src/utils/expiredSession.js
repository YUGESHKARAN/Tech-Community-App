import { clearStore, removeItem } from "./encode";
import {
  IMPERSONATION_ORIGINAL_TOKEN_COOKIE,
  removeAuthToken,
  removeTokenCookie,
} from "./authToken";

export const handleExpiredSession = () => {
  removeAuthToken();
  removeTokenCookie(IMPERSONATION_ORIGINAL_TOKEN_COOKIE);
  removeItem("isAuthenticated");
  clearStore();

  if (window.location.pathname !== "/") {
    window.location.href = "/";
  }
};
