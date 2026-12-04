import { useSyncExternalStore } from "react";

const subscribe = (onChange) => {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
};

// True while the browser reports a connection. Pages use it to pause
// buttons the moment the kitchen's internet drops; a failed request is
// still the final word (navigator.onLine can say "online" with no internet).
const useOnlineStatus = () =>
  useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );

export default useOnlineStatus;
