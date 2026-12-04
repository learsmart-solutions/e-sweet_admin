import { useEffect, useState } from "react";

// Milliseconds left until `until` (a Date.now() time, or null), updated
// every second and 0 once it has passed. For "Try again in 4:32" and
// "Resend code in 0:27".
export const useCountdown = (until) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!until) return undefined;
    const tick = () => setNow(Date.now());
    const timer = setInterval(() => {
      tick();
      if (Date.now() >= until) clearInterval(timer);
    }, 1000);
    // First tick right away, so a new `until` doesn't show a stale time.
    const first = setTimeout(tick, 0);
    return () => {
      clearInterval(timer);
      clearTimeout(first);
    };
  }, [until]);

  return until ? Math.max(0, until - now) : 0;
};
