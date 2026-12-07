import { toCsv, toXlsx } from "../../lib/spreadsheet";

// The export file: orders, daily totals with the summary tiles, and every
// dish's numbers. Excel gets one sheet each; CSV gets them one after another.

const dayKey = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const change = (value, unit = "%") => (value === null ? "" : `${value > 0 ? "+" : ""}${value}${unit}`);

const sheetsFor = ({ report, rows }) => {
  const { summary } = report;
  const orders = [
    ["Order", "Date", "Time", "Items", "Type", "Payment", "Total (₦)"],
    ...rows.map((row) => [row.code, row.date, row.time, row.items, row.type, row.payment, row.total]),
  ];
  const daily = [
    ["Date", "Orders", "Revenue (₦)"],
    ...report.byDay.map((day) => [dayKey(day.date), day.orders, day.revenue]),
    [],
    ["Summary", report.period.label, `Change vs ${report.period.compareLabel}`],
    ["Revenue (₦)", summary.revenue, change(summary.change.revenue)],
    ["Orders", summary.orders, change(summary.change.orders)],
    ["Average order (₦)", summary.averageOrder, change(summary.change.averageOrder)],
    ["Delivery share (%)", summary.deliveryShare, change(summary.change.deliveryShare, " pts")],
    ["Pickup share (%)", summary.orders ? 100 - summary.deliveryShare : 0, ""],
  ];
  const products = [
    ["Dish", "Category", "Units", "Revenue (₦)", "Share (%)", "Top protein", "Top protein (%)"],
    ...[...report.products]
      .sort((a, b) => b.revenue - a.revenue)
      .map((product) => [
        product.name,
        product.category,
        product.units,
        product.revenue,
        product.share,
        product.topProtein?.name ?? "",
        product.topProtein?.share ?? "",
      ]),
  ];
  return [
    { name: "Orders", rows: orders },
    { name: "Daily totals", rows: daily },
    { name: "Products", rows: products },
  ];
};

export const salesFilename = (report, format) => {
  const from = dayKey(report.period.from);
  const last = new Date(report.period.to);
  last.setDate(last.getDate() - 1);
  const to = dayKey(last.toISOString());
  return `esweet-sales-${from === to ? from : `${from}-to-${to}`}.${format}`;
};

export const salesFile = (data, format) => {
  const sheets = sheetsFor(data);
  return format === "csv" ? toCsv(sheets) : toXlsx(sheets);
};
