// The take-away pack rule, in one place for the till, the sample data and
// (later) the API: drinks go in the bag as they are; every other dish
// needs a pack.
export const needsPack = (category) => !/^(drinks?|beverages?)$/i.test((category ?? "").trim());
