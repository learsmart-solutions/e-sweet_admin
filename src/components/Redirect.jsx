import { useEffect } from "react";
import { navigate } from "../lib/router";

// Moves to `to` after render (replacing the history entry), so routing can
// stay a plain function of (route, session).
const Redirect = ({ to }) => {
  useEffect(() => {
    navigate(to, { replace: true });
  }, [to]);
  return null;
};

export default Redirect;
