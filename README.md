# e'sweet Admin

The admin dashboard for **e'sweet**, a container kitchen that takes orders online for pickup and delivery. Kitchen staff use it to run orders, keep the menu up to date and manage riders. The owner also uses it to see sales and stay in touch with customers.

> **Status:** early development. The layout is agreed as a wireframe; the code is just starting.

## What's inside

The dashboard has five sections.

| Section | What it does |
| --- | --- |
| **Order management** | New orders appear in real time with a sound alert. One click moves an order through its stages. Dispatch riders are tracked live on a map. |
| **Menu management** | Switch a dish, protein or extra to "Sold out" the moment it runs out. Edit prices, descriptions and photos. Timed menus (for example breakfast only) come later. |
| **Sales analytics** | Sales broken down by day, category and payment method. Product performance shows best and slowest sellers. All data can be exported to Excel or CSV. |
| **Customers (CRM)** | Order history for every customer. Automated messages: thank-you, welcome, win-back and referral rewards. |
| **Team & roles** | Each person has their own login, and their role decides what they can see. |

### Order stages

```
Pending  →  Ready for dispatch (or Ready for pickup)  →  Completed
```

A rider is assigned when a delivery order is ready. While the rider is on the way, their location shows on the dispatch map.

### Roles

| Permission | Admin | Staff | Rider |
| --- | --- | --- | --- |
| See and update orders | Yes | Yes | Own deliveries only |
| Assign riders | Yes | Yes | No |
| Switch dishes to sold out | Yes | Yes | No |
| Change prices, descriptions and photos | Yes | No | No |
| Sales analytics and export | Yes | No | No |
| Customers and automated messages | Yes | View only | No |
| Manage team and roles | Yes | No | No |

Riders use a separate, phone-first rider view: their current delivery, the customer's address and phone, and buttons for "Picked up" and "Delivered".

## Tech stack

- [React](https://react.dev/)
- [Vite](https://vite.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- Backend and real-time updates: **to be decided**. Live orders, sold-out switches and rider tracking all need a database that pushes updates to the browser.

## Getting started

The Vite project has not been set up yet. Once it is, the usual steps will be:

```bash
git clone git@github.com:learsmart-solutions/e-sweet_admin.git
cd e-sweet_admin
npm install
npm run dev
```

Add any environment variables (backend URL, keys) to a `.env.local` file. Never commit it.

## Build order

1. **Foundation:** admin login, live orders with one-click status updates, menu and sold-out switches.
2. **Delivery:** assign riders, rider view, live dispatch tracking, team and roles.
3. **Insight:** sales analytics and export, customers and automated messages.
4. **Later:** timed menus.

## How we work

- One branch per feature, merged through a pull request.
- Every pull request includes a preview link and a short note on what changed.
- Test on a tablet or laptop (how the kitchen uses it) and on a phone (how riders use it).
- Never commit secrets, customer data or `.env` files.
