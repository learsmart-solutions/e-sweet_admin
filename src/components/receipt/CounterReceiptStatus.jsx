import React, { useEffect, useRef, useState } from "react";
import { printElement, releasePrint } from "../../lib/print";
import ThermalReceipt from "./ThermalReceipt";
import useReceipt from "./useReceipt";

// The "Receipt" line on the counter's Order sent box (Figma 699:18612,
// "Printing on the counter printer…"). With "Print receipt (80 mm)" on, it
// loads the receipt and sends it to the printer straight away; with it off,
// staff can still print one from here.

const linkButton =
  "ml-2 rounded-full font-bold text-tomato underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-tomato";

const CounterReceiptStatus = ({ orderId, printNow }) => {
  const [wanted, setWanted] = useState(printNow);
  const { status, receipt, retry } = useReceipt(wanted ? orderId : null);
  const [printState, setPrintState] = useState("waiting"); // waiting | printing | printed
  const receiptRef = useRef(null);

  // The printed copy stays until this order's box goes (lib/print.js).
  useEffect(() => releasePrint, [orderId]);

  useEffect(() => {
    if (status !== "ready" || printState !== "waiting" || !receiptRef.current) return;
    setPrintState("printing");
    printElement(receiptRef.current, { widthMm: 80 }).then(() => setPrintState("printed"));
  }, [status, printState]);

  const again = () => {
    setPrintState("waiting");
    if (status === "error") retry();
  };

  let text;
  if (!wanted) {
    text = (
      <>
        Not printed
        <button type="button" onClick={() => setWanted(true)} className={linkButton}>
          Print
        </button>
      </>
    );
  } else if (status === "error") {
    text = (
      <>
        Couldn't print
        <button type="button" onClick={again} className={linkButton}>
          Try again
        </button>
      </>
    );
  } else if (printState === "printed") {
    text = (
      <>
        Sent to the printer
        <button type="button" onClick={again} className={linkButton}>
          Print again
        </button>
      </>
    );
  } else {
    text = "Printing on the counter printer…";
  }

  return (
    <>
      <span role="status">{text}</span>
      {/* Laid out off screen: printing copies it, at its real 80 mm size. */}
      {status === "ready" && (
        <span aria-hidden="true" className="pointer-events-none fixed top-0 -left-[9999px]">
          <ThermalReceipt ref={receiptRef} receipt={receipt} />
        </span>
      )}
    </>
  );
};

export default CounterReceiptStatus;
