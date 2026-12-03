import React from "react";

// Figma "Data table row" (444:10781): a cream header row and paper rows
// with a sand line between them. The first column stretches and is bold;
// the rest are fixed width (130px unless `width` is set).
//
//   <DataTable
//     label="Customers"
//     columns={[
//       { key: "name", label: "Customer" },
//       { key: "orders", label: "Orders" },
//       { key: "spent", label: "Spent", align: "right",
//         render: (row) => formatNaira(row.spent) },
//     ]}
//     rows={customers}
//     onRowClick={(row) => openCustomer(row.id)}
//   />
//
// With `onRowClick`, each row is a button in the first cell so it can be
// reached by keyboard; the whole row is still clickable with a mouse.
const cellWidth = (column, index) =>
  index === 0
    ? { flex: "1 1 0", minWidth: 0 }
    : { width: column.width ?? 130, flexShrink: 0 };

const DataTable = ({ label, columns, rows, rowKey = "id", onRowClick, empty }) => (
  <div role="table" aria-label={label} className="overflow-hidden rounded-2xl">
    <div role="rowgroup">
      <div
        role="row"
        className="flex h-10 items-center gap-3 bg-cream px-4 text-[11px] font-bold tracking-[0.06em] text-muted uppercase"
      >
        {columns.map((column, index) => (
          <span
            key={column.key}
            role="columnheader"
            style={cellWidth(column, index)}
            className={column.align === "right" ? "text-right" : ""}
          >
            {column.label}
          </span>
        ))}
      </div>
    </div>
    <div role="rowgroup">
      {rows.length === 0 && empty}
      {rows.map((row) => (
        <div
          key={row[rowKey]}
          role="row"
          onClick={onRowClick ? () => onRowClick(row) : undefined}
          className={`flex min-h-14 items-center gap-3 border-b border-sand bg-cream-light px-4 text-sm ${
            onRowClick ? "cursor-pointer hover:bg-cream" : ""
          }`}
        >
          {columns.map((column, index) => {
            const content = column.render ? column.render(row) : row[column.key];
            return (
              <span
                key={column.key}
                role="cell"
                style={cellWidth(column, index)}
                className={`truncate ${index === 0 ? "font-semibold" : ""} ${
                  column.align === "right" ? "text-right" : ""
                }`}
              >
                {index === 0 && onRowClick ? (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onRowClick(row);
                    }}
                    className="max-w-full truncate rounded text-left font-semibold outline-none focus-visible:ring-2 focus-visible:ring-tomato"
                  >
                    {content}
                  </button>
                ) : (
                  content
                )}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  </div>
);

export default DataTable;
