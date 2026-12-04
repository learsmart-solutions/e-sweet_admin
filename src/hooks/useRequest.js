import { useCallback, useEffect, useRef, useState } from "react";
import { OfflineError } from "../lib/request";
import { subscribe } from "../lib/api";

const LOADING = { status: "loading", data: null, error: null };

// Loads data from src/lib/api.js and keeps it fresh.
//
//   const { status, data, reload } = useRequest(fetchOrders);
//   if (status === "loading") return <Loading />;
//   if (status === "offline") return <OfflineState onRetry={reload} />;
//   if (status === "error") return <ErrorState onRetry={reload} />;
//
// status: "loading" | "ready" | "offline" | "error".
// When any data changes (another page marks an order ready, say), it
// re-fetches quietly: `data` stays on screen until the new copy arrives.
// For a fetch with an argument, pass what it depends on:
//   useRequest(() => fetchOrder(id), [id]);
const useRequest = (fetcher, deps = []) => {
  const [state, setState] = useState(LOADING);
  const callId = useRef(0);
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  // New arguments (another order id): show loading again straight away.
  const depsKey = JSON.stringify(deps);
  const [loadedKey, setLoadedKey] = useState(depsKey);
  if (loadedKey !== depsKey) {
    setLoadedKey(depsKey);
    setState(LOADING);
  }

  // `keepOnError`: a background refresh that fails keeps what's shown.
  const load = useCallback(async ({ keepOnError = false } = {}) => {
    const id = ++callId.current;
    try {
      const data = await fetcherRef.current();
      if (id === callId.current) setState({ status: "ready", data, error: null });
    } catch (error) {
      if (id !== callId.current || keepOnError) return;
      setState({
        status: error instanceof OfflineError ? "offline" : "error",
        data: null,
        error,
      });
    }
  }, []);

  useEffect(() => {
    load();
    const unsubscribe = subscribe(() => load({ keepOnError: true }));
    return () => {
      unsubscribe();
      callId.current += 1; // ignore answers that arrive after unmount
    };
  }, [load, depsKey]);

  // For "Try again" buttons.
  const reload = useCallback(() => {
    setState(LOADING);
    load();
  }, [load]);

  // After saving something: resolves once the screen has the new data, so
  // buttons can stay busy until then (no double taps on stale screens).
  const refresh = useCallback(() => load({ keepOnError: true }), [load]);

  return { ...state, reload, refresh };
};

export default useRequest;
