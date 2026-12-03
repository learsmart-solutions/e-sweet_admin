import { useEffect, useRef } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Open panels and dialogs, newest last.
const openStack = [];

// Behaviour shared by SidePanel and ConfirmDialog while `open`:
// - Escape calls onClose
// - Tab stays inside the box (aria-modal promises the page is out of reach)
// - the page behind doesn't scroll
// - focus moves in (to `initialFocusRef`, else the first control) and goes
//   back to whatever opened it on close
//
// Returns the ref to put on the box.
const useModal = (open, onClose, initialFocusRef) => {
  const boxRef = useRef(null);
  // Keep the latest onClose without re-running the effect (and re-focusing)
  // every time the parent re-renders with a new function.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return undefined;

    const previouslyFocused = document.activeElement;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";

    const box = boxRef.current;
    const first = initialFocusRef?.current ?? box?.querySelector(FOCUSABLE) ?? box;
    first?.focus();

    const token = {};
    openStack.push(token);

    const onKeyDown = (event) => {
      // A dialog opened from a panel sits on top: only it answers keys.
      if (openStack[openStack.length - 1] !== token) return;
      if (event.key === "Escape") {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !box) return;
      const items = [...box.querySelectorAll(FOCUSABLE)];
      if (!items.length) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      const active = document.activeElement;
      if (!box.contains(active)) {
        event.preventDefault();
        firstItem.focus();
      } else if (event.shiftKey && active === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && active === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      openStack.splice(openStack.indexOf(token), 1);
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKeyDown);
      if (previouslyFocused?.isConnected) previouslyFocused.focus?.();
    };
  }, [open, initialFocusRef]);

  return boxRef;
};

export default useModal;
