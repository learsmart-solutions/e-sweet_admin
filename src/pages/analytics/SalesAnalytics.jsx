import React, { useRef, useState } from "react";
import PageHeader from "../../components/PageHeader";
import EmptyState from "../../components/EmptyState";
import SummaryTile from "../../components/ui/SummaryTile";
import Toast from "../../components/ui/Toast";
import { buttonStyles } from "../../components/buttonStyles";
import useRequest from "../../hooks/useRequest";
import { fetchSalesExport, fetchSalesReport } from "../../lib/api";
import { OfflineError } from "../../lib/request";
import { downloadFile } from "../../lib/spreadsheet";
import { formatNaira } from "../../lib/format";
import RangePicker from "./RangePicker";
import SalesChart from "./SalesChart";
import MoneyBreakdown from "./MoneyBreakdown";
import ProductPerformance from "./ProductPerformance";
import ExportDialog from "./ExportDialog";
import { salesFile, salesFilename } from "./salesFile";
import downloadIcon from "../../assets/icons/download.svg";
import wifiOffIcon from "../../assets/icons/wifi-off.svg";

// Figma "Admin · Sales analytics" (456:14440, By hour 457:14543, Export
// 457:14804). Admins only; everyone else gets NoPermission (457:14965).
// Numbers come from fetchSalesReport. The totals, revenue by day and
// payment methods are the API's daily reports, so every order. The API has
// nothing by hour, category or dish yet, so those (and the export's order
// list) are the sales this device logged (lib/salesLog.js), and the page
// says so. If the API can't be read, it's all the device's, as before.

const COMPARE = { today: "vs yesterday", "7d": "vs previous 7 days", "30d": "vs previous 30 days" };

const changeProps = (value, suffix = "") =>
  value === null || value === undefined
    ? {}
    : { change: `${Math.abs(value)}%${suffix}`, trend: value < 0 ? "down" : "up" };

const sinceLabel = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

// Where a device report's numbers come from, and today's total on the server.
const DeviceNote = ({ report, today }) => {
  const server = report.serverToday;
  const missing = server ? server.orders - report.summary.orders : 0;
  return (
    <p className="rounded-[14px] bg-cream-light px-4 py-3 text-sm text-muted">
      {report.since
        ? `Recorded on this device since ${sinceLabel(report.since)}: orders paid while the dashboard was open here. `
        : "Nothing recorded on this device yet. Orders are recorded as they're paid while the dashboard is open here. "}
      {today && server && (
        <span className="font-semibold text-ink">
          {`All orders today (from the server): ${server.orders.toLocaleString("en-NG")} · ${formatNaira(server.revenue)}`}
          {missing > 0 ? ` · ${missing} not on this device` : ""}
        </span>
      )}
    </p>
  );
};

// Which numbers count every order and which only this device's.
const ServerNote = ({ report }) => {
  const todayLeftOut = report.changeDays > 0 && report.changeDays < report.period.days;
  const device = report.since
    ? `${report.deviceOrders.toLocaleString("en-NG")} order${report.deviceOrders === 1 ? "" : "s"} recorded on this device (since ${sinceLabel(report.since)}, while the dashboard was open here)`
    : "orders recorded on this device, and none are yet";
  return (
    <p className="rounded-[14px] bg-cream-light px-4 py-3 text-sm text-muted">
      <span className="font-semibold text-ink">
        Totals, revenue by day and payment methods count every order.
      </span>{" "}
      Orders by hour, categories, dishes and the export&apos;s order list only count the {device}.
      {todayLeftOut ? " Changes compare full days, so today isn't in them until it ends." : ""}
    </p>
  );
};

const Placeholder = ({ className }) => (
  <div aria-hidden="true" className={`animate-pulse rounded-[20px] bg-cream-light motion-reduce:animate-none ${className}`} />
);

const SalesAnalytics = () => {
  const [params, setParams] = useState({ range: "7d" });
  const report = useRequest(() => fetchSalesReport(params), [params]);
  const data = report.status === "ready" ? report.data : null;

  const [exportOpen, setExportOpen] = useState(false);
  const [format, setFormat] = useState("xlsx");
  const [exporting, setExporting] = useState(null); // { count } while the file is made
  const [toast, setToast] = useState(null);
  const toastCount = useRef(0);
  const say = (message, tone = "success") => {
    toastCount.current += 1;
    setToast({ id: toastCount.current, message, tone });
  };

  const download = async () => {
    if (!data || exporting) return;
    const wanted = format;
    const range = params;
    setExporting({ count: exportCount });
    try {
      const result = await fetchSalesExport(range);
      const filename = salesFilename(result.report, wanted);
      downloadFile(salesFile(result, wanted), filename);
      setExportOpen(false);
      say(`Downloaded ${filename}`);
    } catch (error) {
      say(
        error instanceof OfflineError ? "No internet connection. The file wasn't made." : "Couldn't make the file. Try again.",
        "error",
      );
    } finally {
      setExporting(null);
    }
  };

  // From the server, a change needs a day that's over: none yet for Today.
  const noChangeYet = data?.source === "server" && data.changeDays === 0;
  const compare =
    data && !noChangeYet ? (COMPARE[params.range] ?? `vs previous ${data.period.days} days`) : null;
  // The export's order list is this device's orders.
  const exportCount = data ? (data.source === "server" ? data.deviceOrders : data.summary.orders) : 0;

  let subtitle = "Loading sales…";
  if (data) {
    const comparedWith = params.range === "today" ? "yesterday by this time" : data.period.compareLabel;
    subtitle = `${data.period.label}${params.range === "today" ? " so far" : ""}${noChangeYet ? "" : ` · compared with ${comparedWith}`}${data.source === "sample" ? " · sample data" : ""}`;
  } else if (report.status === "offline" || report.status === "error") {
    subtitle = "Couldn't load sales";
  }

  let body;
  if (report.status === "offline" || report.status === "error") {
    body = (
      <div className="grid place-items-center pt-16">
        <EmptyState
          icon={wifiOffIcon}
          title={report.status === "offline" ? "No internet connection" : "Couldn't load sales"}
          action={
            <button type="button" onClick={report.reload} className={buttonStyles.ink}>
              Try again
            </button>
          }
        >
          {report.status === "offline" ? "Check the Wi‑Fi and try again." : "Something went wrong on our side. Try again."}
        </EmptyState>
      </div>
    );
  } else if (!data) {
    body = (
      <div role="status" aria-label="Loading sales" className="flex flex-col gap-3.5">
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((tile) => (
            <Placeholder key={tile} className="h-[126px]" />
          ))}
        </div>
        <div className="grid gap-3.5 xl:grid-cols-[minmax(0,1fr)_380px]">
          <Placeholder className="h-[340px]" />
          <Placeholder className="h-[340px]" />
        </div>
        <Placeholder className="h-[260px]" />
      </div>
    );
  } else {
    const { summary } = data;
    const pickupShare = summary.orders ? 100 - summary.deliveryShare : 0;
    body = (
      <div className="flex flex-col gap-3.5">
        {data.source === "device" && <DeviceNote report={data} today={params.range === "today"} />}
        {data.source === "server" && <ServerNote report={data} />}
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryTile label="Revenue" value={formatNaira(summary.revenue)} compare={compare} {...changeProps(summary.change.revenue)} />
          <SummaryTile label="Orders" value={summary.orders.toLocaleString("en-NG")} compare={compare} {...changeProps(summary.change.orders)} />
          <SummaryTile label="Average order" value={formatNaira(summary.averageOrder)} compare={compare} {...changeProps(summary.change.averageOrder)} />
          <SummaryTile
            label="Delivery vs Pickup"
            value={`${summary.deliveryShare}% · ${pickupShare}%`}
            compare={compare}
            {...changeProps(summary.change.deliveryShare, " delivery")}
          />
        </div>
        {summary.orders === 0 ? (
          <div className="grid place-items-center pt-10">
            <EmptyState title="No sales yet">
              {data.source === "device"
                ? "No orders recorded on this device in this range. Paid orders show up here as they come in while the dashboard is open."
                : "No orders in this range. Pick another range to see sales."}
            </EmptyState>
          </div>
        ) : (
          <>
            <div className="grid items-start gap-3.5 xl:grid-cols-[minmax(0,1fr)_380px]">
              <SalesChart report={data} />
              <MoneyBreakdown report={data} />
            </div>
            <ProductPerformance report={data} />
          </>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3.5 pb-10">
      <PageHeader
        title="Sales analytics"
        subtitle={subtitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <RangePicker value={params} onChange={setParams} />
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              disabled={!data || exportCount === 0}
              className={`${buttonStyles.red} px-4 py-2.5 text-sm`}
            >
              <img src={downloadIcon} alt="" width="16" height="16" />
              Export
            </button>
          </div>
        }
      />
      {body}

      <ExportDialog
        open={exportOpen}
        periodLabel={data ? `${data.period.label} (${data.period.days} day${data.period.days === 1 ? "" : "s"})` : ""}
        orderCount={exporting?.count ?? exportCount}
        format={format}
        onFormatChange={setFormat}
        preparing={Boolean(exporting)}
        onDownload={download}
        onClose={() => setExportOpen(false)}
      />
      <Toast toast={toast} onDone={() => setToast(null)} />
    </div>
  );
};

export default SalesAnalytics;
