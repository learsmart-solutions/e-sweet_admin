import smokyJollof from "../assets/dishes/smoky-jollof.png";
import asunRice from "../assets/dishes/asun-rice.png";
import pastaStirFry from "../assets/dishes/pasta-stir-fry.png";
import friedChicken from "../assets/dishes/fried-chicken.png";
import poundedYam from "../assets/dishes/pounded-yam.png";
import efoRiro from "../assets/dishes/efo-riro.png";
import shawarma from "../assets/dishes/shawarma.png";
import asunPepperedGoat from "../assets/dishes/asun-peppered-goat.png";
import friedTurkey from "../assets/dishes/fried-turkey.png";
import spicyMoiMoi from "../assets/dishes/spicy-moi-moi.png";
import boiledEggs from "../assets/dishes/boiled-eggs.png";
import dodoPepperDip from "../assets/dishes/dodo-pepper-dip.png";
import chilledZobo from "../assets/dishes/chilled-zobo.png";
import chapman from "../assets/dishes/chapman.png";
import juices from "../assets/dishes/juices.png";

// Sample menu, matching the customer app's dishes and prices. Replaced by
// the menu API later; read it through src/lib/api.js, not directly.
//
// stock: "in-stock" | "sold-out" | "hidden" (off the menu, not shown to
// customers). Prices are whole naira.

export const CATEGORIES = ["Rice & Pasta", "Grills", "Swallow & Soup", "Sides", "Drinks"];

const PROTEINS = [
  { id: "chicken", name: "Chicken", price: 0 },
  { id: "turkey", name: "Turkey", price: 500 },
  { id: "goat", name: "Goat meat", price: 700 },
];

const RICE_EXTRAS = [
  { id: "dodo", name: "Dodo", price: 500 },
  { id: "moi-moi", name: "Moi-moi", price: 1000 },
  { id: "egg", name: "Boiled egg", price: 300 },
];

export const MENU = [
  {
    id: "smoky-jollof",
    name: "Smoky jollof & chicken",
    description: "Firewood party jollof",
    category: "Rice & Pasta",
    price: 3500,
    image: smokyJollof,
    stock: "in-stock",
    proteins: PROTEINS,
    extras: RICE_EXTRAS,
  },
  {
    id: "asun-rice",
    name: "Asun rice",
    description: "Peppered goat on savoury rice",
    category: "Rice & Pasta",
    price: 4200,
    image: asunRice,
    stock: "in-stock",
    // Same protein choices as the jollof.
    proteins: PROTEINS,
    extras: RICE_EXTRAS,
  },
  {
    id: "pasta-stir-fry",
    name: "Pasta stir-fry",
    description: "Spaghetti, peppers and beef",
    category: "Rice & Pasta",
    price: 3800,
    image: pastaStirFry,
    stock: "sold-out",
    proteins: PROTEINS,
  },
  {
    id: "lss-chicken",
    name: "LSS chicken",
    description: "Crispy fried quarter chicken",
    category: "Grills",
    price: 4000,
    image: friedChicken,
    stock: "in-stock",
  },
  {
    id: "shawarma",
    name: "Shawarma",
    description: "Chicken, cabbage and cream",
    category: "Grills",
    price: 3000,
    image: shawarma,
    stock: "in-stock",
  },
  {
    id: "asun-peppered-goat",
    name: "Asun (peppered goat)",
    description: "Smoky grilled goat, extra pepper",
    category: "Grills",
    price: 3000,
    image: asunPepperedGoat,
    stock: "in-stock",
  },
  {
    id: "lss-fried-turkey",
    name: "LSS fried turkey",
    description: "Peppered turkey wing",
    category: "Grills",
    price: 2500,
    image: friedTurkey,
    stock: "hidden",
  },
  {
    id: "pounded-yam",
    name: "Pounded yam & egusi",
    description: "With assorted meat and stockfish",
    category: "Swallow & Soup",
    price: 4500,
    image: poundedYam,
    stock: "in-stock",
    proteins: PROTEINS,
  },
  {
    id: "efo-riro",
    name: "Efo riro",
    description: "Spinach stew with assorted meat",
    category: "Swallow & Soup",
    price: 3200,
    image: efoRiro,
    stock: "in-stock",
  },
  {
    id: "spicy-moi-moi",
    name: "Spicy moi-moi",
    description: "Steamed bean pudding",
    category: "Sides",
    price: 1000,
    image: spicyMoiMoi,
    stock: "in-stock",
  },
  {
    id: "dodo-pepper-dip",
    name: "Dodo & pepper dip",
    description: "Fried plantain, hot dip",
    category: "Sides",
    price: 1200,
    image: dodoPepperDip,
    stock: "in-stock",
  },
  {
    id: "boiled-eggs",
    name: "Sliced boiled eggs",
    description: "Two eggs, sliced",
    category: "Sides",
    price: 600,
    image: boiledEggs,
    stock: "sold-out",
  },
  {
    id: "chilled-zobo",
    name: "Chilled zobo",
    description: "50cl",
    category: "Drinks",
    price: 800,
    image: chilledZobo,
    stock: "in-stock",
  },
  {
    id: "chapman",
    name: "Chapman",
    description: "50cl",
    category: "Drinks",
    price: 1500,
    image: chapman,
    stock: "in-stock",
  },
  {
    id: "fresh-juices",
    name: "Fresh juice",
    description: "Orange or pineapple, 35cl",
    category: "Drinks",
    price: 700,
    image: juices,
    stock: "in-stock",
  },
];
