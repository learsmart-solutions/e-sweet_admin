import React from "react";
import { initialOf, signOut } from "../lib/session";
import EmptyState from "../components/EmptyState";

// Stand-in for the driver app (Figma Part 2 · Rider app, phone 390px), which
// Heritage builds after the dashboard foundation. It keeps the driver's
// header so signing in as a driver lands somewhere sensible.
const DriverStandIn = ({ session }) => (
  <div className="mx-auto flex min-h-svh max-w-[430px] flex-col bg-cream">
    <header className="flex items-center gap-3 bg-ink px-4 py-4 text-cream-light">
      <span
        aria-hidden="true"
        className="grid size-10 place-items-center rounded-full bg-tomato font-display text-lg font-extrabold"
      >
        {initialOf(session.name)}
      </span>
      <span className="flex-1 font-bold">{session.name}</span>
      <button
        type="button"
        onClick={signOut}
        className="rounded-full border border-cream-light/40 px-4 py-2 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-gold"
      >
        Sign out
      </button>
    </header>
    <main className="grid flex-1 place-items-center px-4">
      <EmptyState title="Driver app is on its way">
        Your deliveries will show here. The driver screens are being built.
      </EmptyState>
    </main>
  </div>
);

export default DriverStandIn;
