import React, { useEffect, useRef, useState } from "react";
import CounterModal from "../../pages/counter/CounterModal";
import Segmented from "../../pages/analytics/Segmented";
import { buttonStyles } from "../buttonStyles";
import { printElement, releasePrint } from "../../lib/print";
import { receiptText } from "../../lib/receipt";
import printerIcon from "../../assets/icons/printer.svg";
import downloadIcon from "../../assets/icons/download.svg";
import whatsappIcon from "../../assets/icons/whatsapp.svg";
import ThermalReceipt from "./ThermalReceipt";
import DigitalReceipt from "./DigitalReceipt";
import useReceipt from "./useReceipt";

// "Print receipt (80 mm)" from Order details. Figma has the 80 mm receipt
// (619:16363) and the digital one (619:16819) but no screen between the
// button and the printer, so this shows the receipt first: the 80 mm one to
// print, or the digital one to save as a PDF or send on WhatsApp.

const VIEWS = [
  { id: "thermal", label: "80 mm" },
  { id: "digital", label: "Digital" },
];

// wa.me with the customer's number opens their chat; without one,
// WhatsApp asks who to send it to.
const whatsappShareLink = (receipt) => {
  const digits = receipt.customer.phone.replace(/\D/g, "").replace(/^0/, "234");
  return `https://wa.me/${digits}?text=${encodeURIComponent(receiptText(receipt))}`;
};

const ReceiptDialog = ({ orderId, orderCode, onClose }) => {
  const { status, receipt, error, retry } = useReceipt(orderId);
  const [view, setView] = useState("thermal");
  const [printing, setPrinting] = useState(false);
  const thermalRef = useRef(null);
  const digitalRef = useRef(null);

  // The printed copy stays until this receipt closes (lib/print.js: on a
  // tablet the preview is drawn after window.print() returns).
  useEffect(() => releasePrint, [orderId]);

  const print = async (ref, widthMm) => {
    if (!ref.current || printing) return;
    setPrinting(true);
    try {
      await printElement(ref.current, { widthMm });
    } finally {
      setPrinting(false);
    }
  };

  const ready = status === "ready";
  const footer =
    ready &&
    (view === "thermal" ? (
      <button
        type="button"
        disabled={printing}
        onClick={() => print(thermalRef, 80)}
        className={`${buttonStyles.ink} w-full`}
      >
        <img src={printerIcon} alt="" width="18" height="18" className="brightness-0 invert" />
        {printing ? "Printing…" : "Print (80 mm)"}
      </button>
    ) : (
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          disabled={printing}
          onClick={() => print(digitalRef)}
          title="Opens the print window: choose “Save as PDF”"
          className={`${buttonStyles.ghost} px-4`}
        >
          {/* The icon is drawn cream for dark buttons. */}
          <img src={downloadIcon} alt="" width="18" height="18" className="brightness-0" />
          Download PDF
        </button>
        <a
          href={whatsappShareLink(receipt)}
          target="_blank"
          rel="noopener noreferrer"
          className={`${buttonStyles.ink} bg-leaf px-4 hover:bg-leaf hover:brightness-110`}
        >
          <img src={whatsappIcon} alt="" width="18" height="18" className="brightness-0 invert" />
          Send on WhatsApp
        </a>
      </div>
    ));

  return (
    <CounterModal
      open={Boolean(orderId)}
      onClose={onClose}
      width={view === "digital" ? 520 : 420}
      header={
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-display text-xl font-extrabold">Receipt · {orderCode}</h2>
          {ready && <Segmented label="Receipt type" options={VIEWS} value={view} onChange={setView} />}
        </div>
      }
      footer={footer}
    >
      {status === "loading" && (
        <p role="status" className="py-16 text-center text-sm font-semibold text-muted">
          Loading the receipt…
        </p>
      )}
      {status === "error" && (
        <div role="alert" className="flex flex-col items-center gap-3 py-12 text-center">
          <p className="text-sm font-semibold">{error}</p>
          <button type="button" onClick={retry} className={`${buttonStyles.ghost} py-2.5`}>
            Try again
          </button>
        </div>
      )}
      {ready && (
        <div className="flex justify-center rounded-2xl bg-sand/60 p-4">
          {view === "thermal" ? (
            <div className="shadow-[0_6px_18px_rgba(0,0,0,0.12)]">
              <ThermalReceipt ref={thermalRef} receipt={receipt} />
            </div>
          ) : (
            <DigitalReceipt ref={digitalRef} receipt={receipt} />
          )}
        </div>
      )}
    </CounterModal>
  );
};

export default ReceiptDialog;
