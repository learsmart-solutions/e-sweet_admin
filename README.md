# e'sweet Admin

The admin dashboard for **e'sweet**, a container kitchen that takes orders online for pickup and delivery. Attendants and chefs use it to run orders and keep the menu up to date, and drivers use its phone-first driver app. The owner also uses it to see sales and stay in touch with customers.

> **Status:** early development. The layout is agreed as a wireframe; the code is just starting.

## What's inside

The dashboard has five main sections, plus Kitchen orders for chefs.

| Section | What it does |
| --- | --- |
| **Order management** | New orders appear in real time with a sound alert. One click moves an order through its stages. Drivers are tracked live on a map. |
| **Menu management** | Switch a dish, protein or extra to "Sold out" the moment it runs out. Edit prices, descriptions and photos. Timed menus (for example breakfast only) come later. |
| **Sales analytics** | Sales broken down by day, category and payment method. Product performance shows best and slowest sellers. All data can be exported to Excel or CSV. |
| **Customers (CRM)** | Order history for every customer. Automated messages: thank-you, welcome, win-back and referral rewards. |
| **Team & roles** | Each person has their own login, and their role decides what they can see. |

### Order stages

```
Pending  →  In the kitchen  →  Ready for dispatch (or Ready for pickup)  →  Completed
```

Every order, online or walk-in, goes through the kitchen. The attendant taps **Send to kitchen**, the chef cooks it and taps **Ready**, and it comes back to the attendant for dispatch or pickup. If the chef can't make a dish, they send the order back and the attendant offers the customer a swap or a refund.

A driver is assigned when a delivery order is ready. While the driver is on the way, their location shows on the dispatch map.

### Roles

| Permission | Admin | Attendant | Chef | Driver |
| --- | --- | --- | --- | --- |
| See and move live orders, send to kitchen | Yes | Yes | No | No |
| Kitchen orders: mark ready, send a dish back | Yes | No | Yes | No |
| Assign drivers | Yes | Yes | No | No |
| Switch dishes to sold out | Yes | Yes | Yes | No |
| Change prices, descriptions and photos | Yes | No | No | No |
| Cancel an order | Yes | Pending only, with a reason | No | No |
| Sales analytics and export | Yes | No | No | No |
| Customers and automated messages | Yes | No | No | No |
| Manage team and roles | Yes | No | No | No |
| Driver app | No | No | No | Own deliveries only |

Drivers use a separate, phone-first driver app: their current delivery, the customer's address and phone, and buttons for "Picked up" and "Delivered". Delivery orders are paid online, so drivers never collect cash.

## Tech stack

- [React](https://react.dev/)
- [Vite](https://vite.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- Backend and real-time updates: **to be decided**. Live orders, sold-out switches and driver tracking all need a database that pushes updates to the browser.

## Getting started

You need Node 22.

```bash
git clone git@github.com:learsmart-solutions/e-sweet_admin.git
cd e-sweet_admin
npm install
npm run dev
```

Staff log in at `/login` with their phone number and password, and land on their role's home page. Invited people activate their account at `/activate` (SMS code, then a password) and anyone can reset a forgotten password at `/forgot-password`. Until the backend exists these use a stand-in (`src/lib/auth.js`) with the sample accounts in `src/data/accounts.js`; in development the log in page lists them, and the code screens show the code that would have been texted. The session is kept in the browser only.

Before opening a pull request, run `npm run lint` and `npm run build`. CI runs both on every pull request.

Add any environment variables (backend URL, keys) to a `.env.local` file. Never commit it.

### Adding a page

Every dashboard section is listed once in `src/sections.js`: its path, sidebar label and icon, which roles can open it, and who is building it. The sidebar, the "This page is for Admins" screen and the placeholder pages all read from that list.

To ship your page, build it in `src/pages/` and set `page` on its section:

```js
// src/sections.js
import { lazy } from "react";
const MenuPage = lazy(() => import("./pages/menu/MenuPage"));
// …
{ id: "menu", path: "/menu", /* … */ page: MenuPage },
```

Sub-pages (for example `/orders/1042`) belong to the section whose path they start with; read the full path from the `route` prop. Your page also receives `section` and `session` (`{ name, role }`).

Brand colours and fonts are Tailwind tokens in `src/index.css` (`bg-cream`, `text-ink`, `bg-tomato`, `font-display`, …).

### Shared components

Open **`/kit`** in the running app to see every shared component with sample data. Each file starts with a short note on how to use it.

| Component | Figma | Used for |
| --- | --- | --- |
| `PageHeader`, `EmptyState`, `buttonStyles` | Page header, Empty state, Button | Every page |
| `ui/StatusPill` | Admin status pill | Order, driver and team statuses |
| `ui/SummaryTile` | Summary tile | Number cards on Live orders, Sales, Customers |
| `ui/DataTable` | Data table row | Customers, Team, Sales tables |
| `ui/OrderCard` | Order card | Live orders board |
| `ui/DishRow`, `ui/Switch` | Table row · Dish, Switch | Menu and stock |
| `ui/CounterDishTile` | Counter dish tile | Pickup counter |
| `ui/SidePanel` | Order detail drawer, Edit dish panel | Order, dish and customer panels |
| `ui/ConfirmDialog` | Dialog | Cancelling, removing, deleting |
| `ui/Toast` | Toast | "Marked ready", "Cancelled" and other confirmations |

### Sample data

Until the API is ready, pages get data from `src/lib/api.js` (`fetchOrders`, `fetchMenu`, `updateOrderStatus`, `setDishStock`, …). Load it with the `useRequest` hook, which gives you `loading`, `ready`, `offline` and `error` states. Changes are kept in memory until you reload, and every page updates when data changes.

Don't import from `src/data/` in pages. Going through `api.js` means only that one file changes when we connect the real API.

## Build order

1. **Foundation:** admin login, live orders with one-click status updates, menu and sold-out switches.
2. **Delivery:** assign drivers, driver app, live dispatch tracking, team and roles.
3. **Insight:** sales analytics and export, customers and automated messages.
4. **Later:** timed menus.

## How we work

- One branch per feature, merged through a pull request.
- Every pull request includes a preview link and a short note on what changed.
- Test on a tablet or laptop (how the kitchen uses it) and on a phone (how drivers use it).
- Never commit secrets, customer data or `.env` files.
