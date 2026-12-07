import React, { useState } from "react";
import Segmented from "./Segmented";
import DataTable from "../../components/ui/DataTable";
import { formatNaira } from "../../lib/format";

// Figma "Product performance": the five dishes that sold best (by
// revenue) or slowest (fewest plates), with their top protein.
const ROWS = 5;

const bestSellers = (products) =>
  [...products].sort((a, b) => b.revenue - a.revenue || b.units - a.units).slice(0, ROWS);

const slowestSellers = (products) =>
  [...products].sort((a, b) => a.units - b.units || a.revenue - b.revenue).slice(0, ROWS);

const ProductPerformance = ({ report }) => {
  const [view, setView] = useState("best");
  const rows = (view === "best" ? bestSellers : slowestSellers)(report.products).map((product, index) => ({
    ...product,
    rank: index + 1,
  }));

  return (
    <section aria-labelledby="product-performance" className="flex min-w-0 flex-col gap-4 rounded-[20px] bg-cream-light p-[18px]">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="product-performance" className="min-w-0 flex-1 font-display text-lg font-extrabold">
          Product performance
        </h2>
        <Segmented
          label="Show dishes"
          value={view}
          onChange={setView}
          options={[
            { id: "best", label: "Best sellers" },
            { id: "slow", label: "Slowest sellers" },
          ]}
        />
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[620px]">
          <DataTable
            label={view === "best" ? "Best sellers" : "Slowest sellers"}
            columns={[
              {
                key: "name",
                label: "Dish",
                render: (row) => (
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-cream text-xs font-bold">
                      {row.rank}
                    </span>
                    <span className="truncate">{row.name}</span>
                  </span>
                ),
              },
              { key: "units", label: "Units", width: 80, align: "right" },
              { key: "revenue", label: "Revenue", width: 110, align: "right", render: (row) => formatNaira(row.revenue) },
              { key: "share", label: "Share", width: 70, align: "right", render: (row) => `${row.share}%` },
              {
                key: "topProtein",
                label: "Top protein",
                width: 130,
                align: "right",
                render: (row) =>
                  row.topProtein ? (
                    <>
                      {row.topProtein.name} <span className="text-muted">{row.topProtein.share}%</span>
                    </>
                  ) : (
                    <span className="text-muted">—</span>
                  ),
              },
            ]}
            rows={rows}
          />
        </div>
      </div>
    </section>
  );
};

export default ProductPerformance;
