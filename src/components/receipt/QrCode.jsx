import React, { useMemo } from "react";
import qrcode from "qrcode-generator";

// A QR code as one SVG path: sharp at any size, and black on white so the
// thermal printer prints it cleanly. Level M still scans with a crease or
// a grease spot on it.
const QrCode = ({ value, size, label }) => {
  const { count, path } = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(value);
    qr.make();
    const modules = qr.getModuleCount();
    let d = "";
    for (let row = 0; row < modules; row += 1) {
      for (let col = 0; col < modules; col += 1) {
        if (qr.isDark(row, col)) d += `M${col} ${row}h1v1h-1z`;
      }
    }
    return { count: modules, path: d };
  }, [value]);

  return (
    <svg
      viewBox={`0 0 ${count} ${count}`}
      width={size}
      height={size}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
      className="block shrink-0"
    >
      <rect width={count} height={count} fill="#fff" />
      <path d={path} fill="#151312" />
    </svg>
  );
};

export default QrCode;
