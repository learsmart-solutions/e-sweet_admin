// The take-away pack rule, in one place for the till, the sample data and
// (later) the API: drinks go in the bag as they are; every other dish
// needs a pack.
export const needsPack = (category) => !/^(drinks?|beverages?)$/i.test((category ?? "").trim());

// Attendants and chefs get the public menu. An API from before it carried
// each dish's needsPack leaves us to guess: proteins, sides and extras go in
// with the meal. The server's own total still decides what is charged.
export const guessNeedsPack = (category) =>
  needsPack(category) && !/^(proteins?|sides?|extras?)$/i.test((category ?? "").trim());
