import React, { useEffect, useRef, useState } from "react";
import useMediaQuery from "../../hooks/useMediaQuery";
import { useNavCounts } from "../../lib/navCounts";
import { signOut } from "../../lib/session";
import { sectionsFor } from "../../sections";
import Sidebar from "./Sidebar";

// Laptop (1280px and up) shows the full sidebar. Tablet landscape (Figma:
// 1024 × 768) shows the 80px icon sidebar; tapping the logo opens the full
// one over the page.
const WIDE_QUERY = "(min-width: 1280px)";

const AdminShell = ({ session, activeId, children }) => {
  const wide = useMediaQuery(WIDE_QUERY);
  const counts = useNavCounts();
  const sections = sectionsFor(session.role);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const overlayRef = useRef(null);
  const logoRef = useRef(null);

  const showOverlay = overlayOpen && !wide;

  // The overlay behaves like a dialog: focus moves into it, Escape closes
  // it, and focus goes back to the logo button.
  useEffect(() => {
    if (!showOverlay) return undefined;
    const panel = overlayRef.current;
    panel?.querySelector("a, button")?.focus();
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOverlayOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    const returnTo = logoRef.current;
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      returnTo?.querySelector("button")?.focus();
    };
  }, [showOverlay]);

  const sidebarProps = {
    sections,
    activeId,
    counts,
    session,
    onSignOut: signOut,
  };

  return (
    <div className="flex min-h-svh">
      <div ref={logoRef} className="sticky top-0 h-svh shrink-0">
        <Sidebar
          {...sidebarProps}
          collapsed={!wide}
          onLogoClick={() => setOverlayOpen(true)}
          logoExpanded={showOverlay}
        />
      </div>

      {showOverlay && (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label="Close menu"
            tabIndex={-1}
            onClick={() => setOverlayOpen(false)}
            className="absolute inset-0 bg-ink/40"
          />
          <div
            ref={overlayRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="relative h-full w-fit shadow-2xl"
          >
            <Sidebar {...sidebarProps} onNavigate={() => setOverlayOpen(false)} />
          </div>
        </div>
      )}

      {/* Figma tablet frame uses 20px around the page; laptop 28 × 24. */}
      <main className="min-w-0 flex-1 p-5 xl:px-7 xl:py-6">{children}</main>
    </div>
  );
};

export default AdminShell;
