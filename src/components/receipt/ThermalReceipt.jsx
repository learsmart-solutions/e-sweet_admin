import React from "react";
import monoMark from "../../assets/logo-mark-mono.svg";
import { formatAmount, formatAmountKobo, formatNaira } from "../../lib/format";
import {
  STORE,
  customerLine,
  formatReceiptDate,
  moneyRows,
  paymentLine,
  qrLink,
  rowAmount,
  serviceFee,
  shortName,
  siteHost,
  statusLine,
} from "../../lib/receipt";
import QrCode from "./QrCode";

// Figma "Receipt · Thermal 80 mm · Paid online" (619:16364): what the
// counter's 80 mm printer prints. 302 px is 80 mm at 96 px to the inch,
// so the preview is the paper's real size. Black only: thermal printers
// have no colour, and grey comes out speckled.

const Divider = () => <hr className="my-0 w-full border-0 border-t-[1.5px] border-dashed border-ink" />;

const Row = ({ label, children, strong = false, ...props }) => (
  <div {...props} className={`flex w-full items-start gap-2 text-[12px] ${strong ? "font-medium" : ""}`}>
    <span className="min-w-0 flex-1">{label}</span>
    <span className="shrink-0 text-right whitespace-nowrap">{children}</span>
  </div>
);

const ThermalReceipt = ({ receipt, ref }) => {
  const delivery = receipt.type === "delivery";
  const { payment } = receipt;
  const cash = payment && !payment.online && payment.channel === "cash";
  const fee = serviceFee(receipt);

  return (
    <div
      ref={ref}
      className="flex w-[302px] flex-col items-center gap-2.5 bg-white px-4 pt-6 pb-7 font-mono leading-normal text-ink"
    >
      <img src={monoMark} alt="" width="96" height="58" className="block h-[58px] w-24" />
      <p className="font-logo text-[30px] leading-none font-extrabold">e'sweet</p>
      <p className="font-logo text-[13px] font-extrabold">Your belle go thank you</p>
      <p className="w-full text-center text-[11px] leading-4">
        {STORE.address}
        <br />
        {STORE.phone}
        <br />
        {siteHost}
      </p>

      <Divider />

      <div className="flex w-full flex-col gap-0.5 text-center">
        <p className="text-[12px] font-medium">{statusLine(receipt)}</p>
        <p className="font-display text-[34px] leading-tight font-extrabold">{receipt.code}</p>
      </div>

      <Row label="Date">{formatReceiptDate(receipt.date)}</Row>
      {receipt.servedBy && <Row label="Served by">{shortName(receipt.servedBy)}</Row>}
      <Row label="Customer">{customerLine(receipt)}</Row>
      {!delivery && receipt.callNumber != null && (
        <Row label="Pickup number" strong>
          {String(receipt.callNumber).padStart(3, "0")}
        </Row>
      )}

      <Divider />

      {receipt.items.map((item) => (
        <div key={item.id} className="flex w-full gap-1.5 text-[12px] font-medium">
          <span className="shrink-0">{item.qty}×</span>
          <span className="min-w-0 flex-1">
            {item.name}
            {item.options && <span className="block text-[11px] font-normal">{item.options}</span>}
          </span>
          <span className="shrink-0 whitespace-nowrap">{formatAmount(item.lineTotal)}</span>
        </div>
      ))}

      <Divider />

      {moneyRows(receipt).map((row) => (
        <Row key={row.label} label={row.label}>
          {rowAmount(row, formatAmount)}
        </Row>
      ))}

      <div className="flex w-full items-center gap-2 border-y-2 border-ink py-2 font-display font-extrabold">
        <span className="flex-1 text-[18px]">TOTAL</span>
        <span className="text-[22px] whitespace-nowrap">{formatNaira(receipt.total)}</span>
      </div>

      <Row label="Payment">{paymentLine(receipt)}</Row>
      {/* On screen for staff only: printing leaves it out (lib/print). */}
      {fee && (
        <Row label="Service fee" data-staff-only="">
          {formatAmountKobo(fee)}
        </Row>
      )}
      {cash && payment.cashReceived != null && (
        <>
          <Row label="Cash received">{formatAmount(payment.cashReceived)}</Row>
          <Row label="Change">{formatAmount(payment.change)}</Row>
        </>
      )}
      {payment?.reference && <Row label="Reference">{payment.reference}</Row>}

      {(delivery || receipt.note) && (
        <>
          <Divider />
          <div className="flex w-full flex-col gap-0.5">
            {delivery && (
              <>
                <p className="text-[11px] font-medium">DELIVER TO</p>
                <p className="text-[12px] leading-4">
                  {receipt.address}
                  {receipt.landmark && (
                    <>
                      <br />
                      Landmark: {receipt.landmark}
                    </>
                  )}
                </p>
              </>
            )}
            {receipt.note && <p className="text-[12px] font-medium">Kitchen note: {receipt.note}</p>}
          </div>
        </>
      )}

      <Divider />

      <QrCode
        value={qrLink(receipt)}
        size={96}
        label={receipt.walkIn ? "QR code: order online" : "QR code: track this order"}
      />
      <p className="text-[11px]">{receipt.walkIn ? "Scan to order online" : "Scan to track or reorder"}</p>
      <p className="font-logo text-base font-extrabold">Your belle go thank you!</p>
      <p className="w-full text-center text-[10px] leading-[14px]">
        Questions? WhatsApp us {STORE.whatsappHours}.
        <br />
        Keep this receipt for refunds.
      </p>
    </div>
  );
};

export default ThermalReceipt;
