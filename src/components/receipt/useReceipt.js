import { useEffect, useState } from "react";
import { fetchReceipt } from "../../lib/api";
import { OfflineError } from "../../lib/request";

// Loads one order's receipt (lib/api.js fetchReceipt) once. Unlike
// useRequest it doesn't refetch every time the board polls: a paid order's
// prices don't change.
//
//   const { status, receipt, error, retry } = useReceipt(orderId);
//   status: "idle" (no id) | "loading" | "ready" | "error"

const IDLE = { status: "idle", receipt: null, error: null };
const LOADING = { status: "loading", receipt: null, error: null };

const messageFor = (error) => {
  if (error instanceof OfflineError) return "You're offline. Connect to the internet to load the receipt.";
  // The API answers 404 for an order never paid, but board orders are all
  // paid, so here it usually means the API doesn't have receipts yet.
  if (error?.status === 404) return "Couldn't find a receipt for this order. Try again in a moment.";
  return error?.message || "Couldn't load the receipt.";
};

const useReceipt = (id) => {
  const [attempt, setAttempt] = useState(0);
  // The answer, tagged with the id and attempt it's for, so a new id (or
  // Try again) shows loading until its own answer arrives.
  const [answer, setAnswer] = useState({ key: null, ...IDLE });
  const key = id ? `${id}#${attempt}` : null;

  useEffect(() => {
    if (!key) return undefined;
    let live = true;
    fetchReceipt(id).then(
      (receipt) => live && setAnswer({ key, status: "ready", receipt, error: null }),
      (error) => live && setAnswer({ key, status: "error", receipt: null, error: messageFor(error) }),
    );
    return () => {
      live = false;
    };
  }, [id, key]);

  const state = !key ? IDLE : answer.key === key ? answer : LOADING;
  return {
    status: state.status,
    receipt: state.receipt,
    error: state.error,
    retry: () => setAttempt((count) => count + 1),
  };
};

export default useReceipt;
