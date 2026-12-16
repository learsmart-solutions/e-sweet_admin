// Prints one element on a page cut to its size: the 80 mm thermal receipt
// on the counter printer, or the digital receipt as a PDF ("Save as PDF"
// in the print dialog).
//
// A copy of the element goes in a .print-host at the end of <body>, and
// index.css hides everything else while printing. The page is the
// element's own size (96 px to the inch), so the roll printer cuts it
// where the receipt ends instead of after a whole A4 page.
//
// The copy stays until the next print or until the screen that printed
// calls releasePrint() (the receipt closes), not just until afterprint.
// On a tablet (Chrome on Android, Safari on iPad) window.print() returns
// at once and afterprint fires straight away, before the print preview is
// drawn: removing the copy then left a page with everything hidden, so the
// preview was blank. While the copy is there it's hidden on screen.

const MM_PER_PX = 25.4 / 96;

// The .print-host and its @page rule, from the last print.
let copy = null;
// Resolves the last print's promise, if afterprint never came.
let finishPending = null;

/** Removes the last print's copy. Call it when the receipt closes. */
export const releasePrint = () => {
  copy?.host.remove();
  copy?.page.remove();
  copy = null;
};

/**
 * printElement(node, { widthMm: 80 }). Resolves once the print dialog has
 * closed (straight away on tablets, where the browser doesn't wait for it).
 */
export const printElement = (element, { widthMm } = {}) => {
  finishPending?.();
  releasePrint();

  const rect = element.getBoundingClientRect();
  const width = widthMm ?? Math.ceil(rect.width * MM_PER_PX);
  // A little extra so rounding never spills a last line onto a second page.
  const height = Math.ceil(rect.height * MM_PER_PX) + 2;

  const host = document.createElement("div");
  host.className = "print-host";
  host.appendChild(element.cloneNode(true));

  const page = document.createElement("style");
  page.textContent = `@page { size: ${width}mm ${height}mm; margin: 0; }`;

  document.head.appendChild(page);
  document.body.appendChild(host);
  copy = { host, page };

  return new Promise((resolve) => {
    const done = () => {
      window.removeEventListener("afterprint", done);
      finishPending = null;
      resolve();
    };
    finishPending = done;
    window.addEventListener("afterprint", done);
    window.print();
  });
};
