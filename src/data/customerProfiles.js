// Sample extra details for the Customers page, by customer id (see
// CUSTOMERS in people.js). Read them through src/lib/customersApi.js.
//
//   favourite   { dish, count }: the dish they've ordered most
//   referred    friends who signed up with their referral code
//   note        saved by staff (allergies, how they like it), or ""
//   history     orders before today, newest first:
//               [{ code, date: "YYYY-MM-DD", summary, total }]
// Today's orders come from the live board (orders.js) and are added on top.

export const CUSTOMER_PROFILES = {
  "c-femi": {
    favourite: { dish: "Asun rice", count: 3 },
    referred: 0,
    note: "",
    history: [
      { code: "#ES-0912", date: "2026-11-10", summary: "Asun rice, Chapman", total: 6300 },
      { code: "#ES-0871", date: "2026-10-28", summary: "Asun rice ×2", total: 8800 },
      { code: "#ES-0820", date: "2026-10-12", summary: "Shawarma, Chilled zobo", total: 4500 },
    ],
  },
  "c-ngozi": {
    favourite: { dish: "Efo riro", count: 2 },
    referred: 1,
    note: "Pays at the counter",
    history: [
      { code: "#ES-0868", date: "2026-11-03", summary: "Efo riro, Pounded yam", total: 5400 },
      { code: "#ES-0806", date: "2026-10-06", summary: "Efo riro", total: 3600 },
    ],
  },
  "c-sam": {
    favourite: { dish: "Smoky jollof & chicken", count: 1 },
    referred: 0,
    note: "",
    history: [
      { code: "#ES-1036", date: "2026-12-03", summary: "Smoky jollof & chicken ×2", total: 7400 },
    ],
  },
  "c-ada": {
    favourite: { dish: "Smoky jollof & chicken", count: 7 },
    referred: 3,
    note: "Less pepper, please · allergy: peanuts",
    history: [
      { code: "#ES-1012", date: "2026-11-18", summary: "Jollof, Asun, Zobo", total: 12900 },
      { code: "#ES-0951", date: "2026-11-14", summary: "Pounded yam & efo", total: 4700 },
      { code: "#ES-0902", date: "2026-11-10", summary: "Shawarma ×2", total: 6100 },
    ],
  },
  "c-tunde": {
    favourite: { dish: "Shawarma", count: 4 },
    referred: 1,
    note: "",
    history: [
      { code: "#ES-1021", date: "2026-11-29", summary: "Shawarma ×2, Chapman", total: 7300 },
      { code: "#ES-0960", date: "2026-11-21", summary: "LSS chicken", total: 4200 },
    ],
  },
  "c-chioma": {
    favourite: { dish: "Pasta stir-fry", count: 9 },
    referred: 5,
    note: "Delivers to Hall 4 main gate; call on arrival",
    history: [
      { code: "#ES-1030", date: "2026-12-02", summary: "Pasta stir-fry ×3", total: 11400 },
      { code: "#ES-1009", date: "2026-11-27", summary: "Pasta stir-fry, Spicy moi-moi", total: 5800 },
      { code: "#ES-0977", date: "2026-11-24", summary: "Smoky jollof & chicken ×2", total: 7400 },
    ],
  },
  "c-ibrahim": {
    favourite: null,
    referred: 0,
    note: "",
    history: [],
  },
  "c-funke": {
    favourite: { dish: "Fried turkey", count: 3 },
    referred: 0,
    note: "",
    history: [
      { code: "#ES-0874", date: "2026-10-28", summary: "Fried turkey, Dodo", total: 4900 },
      { code: "#ES-0812", date: "2026-10-09", summary: "Fried turkey ×2", total: 5400 },
    ],
  },
  "c-emeka": {
    favourite: { dish: "Asun (peppered goat)", count: 2 },
    referred: 2,
    note: "",
    history: [
      { code: "#ES-1027", date: "2026-12-01", summary: "Asun (peppered goat), Chapman", total: 5200 },
    ],
  },
};
