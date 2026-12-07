// Sent to the kitchen and waiting for the chef to mark it ready. Shared by
// the stand-in API, the Live orders board and the chef's Kitchen orders page.
export const inKitchen = (order) =>
  order.status === "Pending" && Boolean(order.sentToKitchenAt);
