import React, { useState } from "react";
import { navigate } from "../../lib/router";
import { signOut } from "../../lib/session";
import { ApiError, OfflineError } from "../../lib/request";
import {
  fetchRiderDay,
  markDelivered,
  markDeliveryFailed,
  setRiderOnline,
  updateOrderStatus,
} from "../../lib/api";
import useRequest from "../../hooks/useRequest";
import Redirect from "../../components/Redirect";
import RiderBar from "./RiderBar";
import DeliveryScreen from "./DeliveryScreen";
import { NextDeliveries, NoDeliveries, OfflineScreen } from "./RiderHomeScreens";
import { bigButton } from "./riderStyles";

// The rider app (Figma Part 2 · Rider app, phone 390px). Riders only ever
// see this; every other address sends them here.
//
//   /driver          offline, nothing to do, one delivery, or the queue
//   /driver/ES-1047  the delivery to work on now
const errorText = (error) =>
  error instanceof OfflineError
    ? "No internet. Try again when you have signal."
    : error instanceof ApiError
      ? error.message
      : "That didn't save. Try again.";

const Frame = ({ dark = false, children }) => (
  <div className={`mx-auto flex min-h-svh w-full max-w-[430px] flex-col ${dark ? "bg-ink" : "bg-cream"}`}>
    {children}
  </div>
);

const Message = ({ title, children, action }) => (
  <Frame>
    <main className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="font-display text-2xl font-extrabold">{title}</h1>
      {children && <p className="text-muted">{children}</p>}
      {action}
    </main>
  </Frame>
);

const RiderApp = ({ session, route }) => {
  const { status, data, reload, refresh } = useRequest(
    () => fetchRiderDay(session),
    [session.id],
  );
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);

  if (status === "loading") return <Message title="Loading your deliveries…" />;
  if (status !== "ready") {
    return (
      <Message
        title={status === "offline" ? "No internet" : "Something went wrong"}
        action={
          <div className="flex w-full flex-col gap-3 pt-4">
            <button type="button" onClick={reload} className={`${bigButton} bg-ink text-cream-light`}>
              Try again
            </button>
            <button type="button" onClick={signOut} className="py-2 text-sm font-bold underline">
              Sign out
            </button>
          </div>
        }
      >
        {status === "offline"
          ? "Your deliveries will show when you have signal."
          : "We couldn't load your deliveries."}
      </Message>
    );
  }

  const { rider, current, next } = data;

  // Saves, waits for the refreshed screen data (buttons stay busy so they
  // can't be tapped twice), then runs `after`.
  const act = async (work, after) => {
    setBusy(true);
    setActionError(null);
    try {
      await work();
      await refresh();
      after?.();
    } catch (error) {
      setActionError(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  const orderId = route.split("/")[2];
  // Only the current delivery has its own page; old links go back home.
  if (orderId && orderId !== current?.id) return <Redirect to="/driver" />;

  let screen;
  if (!rider.online) {
    screen = (
      <OfflineScreen
        busy={busy}
        onGoOnline={() => act(() => setRiderOnline(rider.id, true))}
        onSignOut={signOut}
      />
    );
  } else if (current && (orderId || next.length === 0)) {
    screen = (
      <DeliveryScreen
        key={current.id}
        order={current}
        riderName={rider.name}
        busy={busy}
        showBack={next.length > 0}
        onPickedUp={() => act(() => updateOrderStatus(current.id, "On the way"))}
        onDelivered={() =>
          act(
            () => markDelivered(rider.id, current.id),
            () => navigate("/driver", { replace: true }),
          )
        }
        onFailed={(reason) =>
          act(
            () => markDeliveryFailed(current.id, reason),
            () => navigate("/driver", { replace: true }),
          )
        }
      />
    );
  } else if (current || next.length > 0) {
    screen = <NextDeliveries current={current} next={next} />;
  } else {
    screen = <NoDeliveries deliveredToday={rider.deliveredToday} />;
  }

  return (
    <Frame dark={!rider.online}>
      <RiderBar
        rider={rider}
        busy={busy}
        onToggle={(online) => act(() => setRiderOnline(rider.id, online))}
      />
      {actionError && (
        <p role="alert" className="bg-tomato px-4 py-2.5 text-sm font-semibold text-cream-light">
          {actionError}
        </p>
      )}
      {screen}
    </Frame>
  );
};

export default RiderApp;
