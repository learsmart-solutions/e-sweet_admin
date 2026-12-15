// Prints one element on a page cut to its size: the 80 mm thermal receipt
// on the counter printer, or the digital receipt as a PDF ("Save as PDF"
// in the print dialog).
//
// A copy of the element goes in a .print-host at the end of <body>, and
// index.css hides everything else while printing. The page is the
// element's own size (96 px to the inch), so the roll printer cuts it
// where the receipt ends instead of after a whole A4 page.

const MM_PER_PX = 25.4 / 96;

let cleanUp = null;

/**
 * printElement(node, { widthMm: 80 }). Resolves once the print dialog has
 * closed (or straight away where the browser doesn't wait for it).
 */
export const printElement = (element, { widthMm } = {}) => {
  // A dialog left open in another tab (or a browser that never sent
  // afterprint) mustn't leave its copy behind.
  cleanUp?.();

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

  return new Promise((resolve) => {
    const done = () => {
      window.removeEventListener("afterprint", done);
      host.remove();
      page.remove();
      cleanUp = null;
      resolve();
    };
    cleanUp = done;
    window.addEventListener("afterprint", done);
    window.print();
  });
};
