// Sample customers, team and drivers. Made-up names; phone numbers use the
// unassigned 0800 000 range so nobody real gets called by mistake. Read
// them through src/lib/api.js, not directly.

export const CUSTOMERS = [
  // Three customers with no orders on the live board, so Customers has
  // someone who hasn't ordered lately and someone brand new.
  {
    id: "c-femi",
    name: "Femi Taiwo",
    phone: "0800 000 0109",
    address: "14 Ilogbo Road, Ota",
    landmark: "Opposite the church",
    joined: "2026-08-02",
    orders: 6,
    spent: 29700,
    lastOrder: "2026-11-10",
  },
  {
    id: "c-ngozi",
    name: "Ngozi Okonkwo",
    phone: "0800 000 0110",
    address: "Pickup only",
    landmark: "",
    joined: "2026-09-21",
    orders: 3,
    spent: 14600,
    lastOrder: "2026-11-03",
  },
  {
    id: "c-sam",
    name: "Sam Kalu",
    phone: "0800 000 0111",
    address: "2 Canaan Estate, Ota",
    landmark: "Green gate",
    joined: "2026-12-03",
    orders: 1,
    spent: 7400,
    lastOrder: "2026-12-03",
  },
  {
    id: "c-ada",
    name: "Ada Okafor",
    phone: "0800 000 0101",
    address: "20A Idiroko Road, Sango Otta",
    landmark: "Blue gate opposite the pharmacy",
    joined: "2026-08-14",
    orders: 14,
    spent: 96500,
    lastOrder: "2026-12-03",
  },
  {
    id: "c-tunde",
    name: "Tunde Bakare",
    phone: "0800 000 0102",
    address: "5 Ijoko Road, Ota",
    landmark: "Behind the filling station",
    joined: "2026-09-02",
    orders: 6,
    spent: 31200,
    lastOrder: "2026-12-02",
  },
  {
    id: "c-chioma",
    name: "Chioma Eze",
    phone: "0800 000 0103",
    address: "Covenant University, Hall 4",
    landmark: "Main gate pickup",
    joined: "2026-10-11",
    orders: 21,
    spent: 142800,
    lastOrder: "2026-12-03",
  },
  {
    id: "c-ibrahim",
    name: "Ibrahim Musa",
    phone: "0800 000 0104",
    address: "12 Lusada Road, Atan",
    landmark: "Yellow storey building",
    joined: "2026-11-20",
    orders: 1,
    spent: 4300,
    lastOrder: "2026-11-20",
  },
  {
    id: "c-funke",
    name: "Funke Adeyemi",
    phone: "0800 000 0105",
    address: "Pickup only",
    landmark: "",
    joined: "2026-07-30",
    orders: 9,
    spent: 40100,
    lastOrder: "2026-10-28",
  },
  {
    id: "c-emeka",
    name: "Emeka Nwosu",
    phone: "0800 000 0106",
    address: "3 Oju Ore Estate, Ota",
    landmark: "Close to the market",
    joined: "2026-09-18",
    orders: 4,
    spent: 22600,
    lastOrder: "2026-12-01",
  },
  {
    id: "c-bisi",
    name: "Bisi Ogunleye",
    phone: "0800 000 0107",
    address: "7 Joju Road, Sango Otta",
    landmark: "Yellow bungalow after the mosque",
    joined: "2026-10-05",
    orders: 7,
    spent: 38900,
    lastOrder: "2026-12-04",
  },
  {
    id: "c-kemi",
    name: "Kemi Ajayi",
    phone: "0800 000 0108",
    address: "Ota Industrial Estate, Gate 2",
    landmark: "Ask for the canteen",
    joined: "2026-11-02",
    orders: 3,
    spent: 41700,
    lastOrder: "2026-12-04",
  },
];

// role: "admin" | "attendant" | "chef" (drivers are listed separately
// below; RIDERS keeps its name until the backend schema renames it).
// status: "Active" | "Invited" (see StatusPill).
export const TEAM = [
  { id: "t-heritage", name: "Heritage A.", role: "admin", phone: "0800 000 0201", status: "Active", lastSeen: "Online now" },
  { id: "t-sade", name: "Sade K.", role: "attendant", phone: "0800 000 0202", status: "Active", lastSeen: "Online now" },
  { id: "t-bisi", name: "Bisi O.", role: "attendant", phone: "0800 000 0203", status: "Active", lastSeen: "Yesterday" },
  { id: "t-kola", name: "Kola F.", role: "attendant", phone: "0800 000 0204", status: "Invited", lastSeen: "Not joined yet" },
  { id: "t-tunde", name: "Tunde E.", role: "chef", phone: "0800 000 0205", status: "Active", lastSeen: "Online now" },
];

// `online` is the rider's own switch in the rider app. fetchRiders adds
// `status` ("Available" | "On the way" | "Offline", see StatusPill) and
// `deliveredToday` from the orders.
export const RIDERS = [
  { id: "r-musa", name: "Musa I.", phone: "0800 000 0301", bike: "Bike · OTA 112 KJ", online: true },
  { id: "r-segun", name: "Segun A.", phone: "0800 000 0302", bike: "Bike · OTA 478 LM", online: true },
  { id: "r-yusuf", name: "Yusuf B.", phone: "0800 000 0303", bike: "Bike · OTA 905 PQ", online: false, invited: true },
];
