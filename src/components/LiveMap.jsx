import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import logoMark from "../assets/logo-mark.svg";
import { isStale } from "../lib/location";

// The live dispatch map (Figma "Dispatch" panel and "Dispatch · full
// screen", 452:13767), drawn with Leaflet on OpenStreetMap tiles. The
// provider was "still to be chosen" in Figma; OSM needs no key. Before
// launch, move to a tile provider with a usage plan (OSM's public tiles are
// for light use only).
//
//   kitchen   { lat, lng }
//   drivers   [{ id, name, status, job?, fix?: { lat, lng, at } }]
//             status: "On the way" | "Available" | "Offline"
//   dropOffs  [{ id, code, lat, lng }] delivery pins to show
//   compact   smaller labels for the side panel / phone
//   fitPadding  { topLeft: [x, y], bottomRight: [x, y] } room to keep clear
//             of panels drawn over the map when it first fits the markers
//
// The map fits everything once when it first has drivers; after that it
// leaves the view alone so staff can pan and zoom while it updates.

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const pill = (html, className) =>
  L.divIcon({
    className: "",
    html: `<div class="${className}">${html}</div>`,
    iconSize: null,
    iconAnchor: [0, 0],
  });

const kitchenIcon = (compact) =>
  pill(
    `<img src="${logoMark}" alt="" class="${compact ? "h-3" : "h-4"} w-auto" />${compact ? "" : "<span>Kitchen</span>"}`,
    `-translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 rounded-full border-2 border-cream-light bg-tomato ${
      compact ? "px-1.5 py-1" : "px-3 py-1.5"
    } text-[13px] font-bold whitespace-nowrap text-cream-light shadow-md`,
  );

const driverIcon = (driver, stale, compact, now) => {
  const initial = escapeHtml(driver.name.charAt(0));
  const name = escapeHtml(driver.name.split(" ")[0]);
  const avatar = (bg) =>
    `<span class="grid size-6 shrink-0 place-items-center rounded-full ${bg} font-display text-xs font-extrabold">${initial}</span>`;

  if (stale && driver.status !== "Offline") {
    const mins = driver.fix ? Math.round((now - Date.parse(driver.fix.at)) / 60000) : null;
    const label = compact
      ? ""
      : `<span>${name}${driver.job ? ` · ${escapeHtml(driver.job.code)}` : ""}${mins != null ? ` · last seen ${mins} min ago` : ""}</span>`;
    return pill(
      `${avatar("bg-sand text-ink")}${label}`,
      "-translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 rounded-full border-2 border-dashed border-tomato bg-cream-light py-1 pr-3 pl-1 text-xs font-bold whitespace-nowrap text-tomato shadow-md",
    );
  }
  if (driver.status === "Offline") {
    return pill(
      `${avatar("bg-sand text-ink")}${compact ? "" : `<span>${name} · offline</span>`}`,
      "-translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 rounded-full bg-cream-light py-1 pr-3 pl-1 text-xs font-bold whitespace-nowrap text-muted opacity-80 shadow",
    );
  }
  const onTheWay = driver.status === "On the way";
  const label = compact
    ? ""
    : `<span>${name}${onTheWay && driver.job ? ` · ${escapeHtml(driver.job.code)}` : " · available"}</span>`;
  return pill(
    `${avatar("bg-cream-light text-ink")}${label}`,
    `-translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 rounded-full border-2 border-cream-light ${
      onTheWay ? "bg-ink" : "bg-leaf"
    } py-0.5 ${compact ? "pr-0.5" : "pr-3"} pl-0.5 text-xs font-bold whitespace-nowrap text-cream-light shadow-md`,
  );
};

const pinIcon = (code, compact) =>
  pill(
    `<svg viewBox="0 0 24 24" width="${compact ? 22 : 30}" height="${compact ? 22 : 30}" fill="#FFFBF3" stroke="#D7261E" stroke-width="2.2" stroke-linejoin="round"><path d="M12 21.5s7-6.2 7-11.8a7 7 0 0 0-14 0c0 5.6 7 11.8 7 11.8z"/><circle cx="12" cy="9.7" r="2.4"/></svg>${
      compact ? "" : `<span class="rounded-full bg-cream-light px-1.5 text-[11px] font-bold text-tomato shadow">${escapeHtml(code)}</span>`
    }`,
    "-translate-x-1/2 -translate-y-full flex flex-col items-center",
  );

const LiveMap = ({ kitchen, drivers = [], dropOffs = [], compact = false, fitPadding, className = "", label }) => {
  const boxRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const fittedRef = useRef(false);

  // Create the map once.
  useEffect(() => {
    const map = L.map(boxRef.current, {
      zoomControl: false,
      attributionControl: true,
      scrollWheelZoom: !compact,
    }).setView([kitchen.lat, kitchen.lng], 14);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    // Bottom-left keeps the zoom buttons clear of title bars drawn on top.
    if (!compact) L.control.zoom({ position: "bottomleft" }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    // The box can change size (panels opening, rotating a tablet).
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(boxRef.current);
    return () => {
      resize.disconnect();
      map.remove();
      mapRef.current = null;
      fittedRef.current = false;
    };
  }, [kitchen.lat, kitchen.lng, compact]);

  // Redraw the markers whenever positions or statuses change.
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    const now = Date.now();
    layer.clearLayers();

    const points = [[kitchen.lat, kitchen.lng]];

    dropOffs.forEach((drop) => {
      L.marker([drop.lat, drop.lng], { icon: pinIcon(drop.code, compact), keyboard: false, title: `Drop-off ${drop.code}` }).addTo(layer);
      points.push([drop.lat, drop.lng]);
    });

    drivers.forEach((driver) => {
      if (!driver.fix) return;
      const at = [driver.fix.lat, driver.fix.lng];
      const stale = isStale(driver.fix, now);
      const drop = driver.job?.dropOff;
      if (driver.status === "On the way" && drop) {
        // Kitchen → driver (where they've been), driver → drop-off (to go).
        L.polyline([[kitchen.lat, kitchen.lng], at], { color: "#D7261E", weight: 3, opacity: 0.35 }).addTo(layer);
        L.polyline([at, [drop.lat, drop.lng]], {
          color: stale ? "#9E9187" : "#D7261E",
          weight: 3,
          dashArray: "8 6",
        }).addTo(layer);
      }
      L.marker(at, {
        icon: driverIcon(driver, stale, compact, now),
        keyboard: false,
        title: `${driver.name} · ${driver.status}`,
        zIndexOffset: driver.status === "On the way" ? 500 : 0,
      }).addTo(layer);
      points.push(at);
    });

    L.marker([kitchen.lat, kitchen.lng], { icon: kitchenIcon(compact), keyboard: false, title: "Kitchen", zIndexOffset: 1000 }).addTo(layer);

    if (!fittedRef.current && drivers.some((d) => d.fix)) {
      const pad = compact ? [20, 20] : [70, 70];
      map.fitBounds(L.latLngBounds(points), {
        paddingTopLeft: fitPadding?.topLeft ?? pad,
        paddingBottomRight: fitPadding?.bottomRight ?? pad,
        maxZoom: 15,
      });
      fittedRef.current = true;
    }
  }, [kitchen, drivers, dropOffs, compact, fitPadding]);

  return (
    <div
      ref={boxRef}
      role="region"
      aria-label={label ?? "Live map of drivers and drop-offs"}
      className={`live-map isolate ${className}`}
    />
  );
};

export default LiveMap;
