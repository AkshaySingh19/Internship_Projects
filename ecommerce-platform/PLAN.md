# Project 1: E-Commerce Platform

## Stack & Layout
- Backend: Node.js, Express.js, Mongoose, dotenv, cors, helmet, bcrypt, jsonwebtoken, express-validator (or Zod)
- Frontend: React with Vite (JavaScript), React Router, Axios, Tailwind CSS
- Models: User (name, email, password, role), Product (name, description, price, category, tags, image, stock), Order (user, items, total, status, paid).

## Steps

### Step 1. Project setup and login
Create the server (Express, Mongoose, dotenv, cors) and client (Vite React, Tailwind, React Router, Axios). Connect to MongoDB Atlas. Build register and login APIs with bcrypt and JWT, an auth middleware, and a GET /api/auth/me route. Build Login and Register pages, a navbar that shows the user, and a logout button.
Check: you can register, log in, refresh the page and stay logged in, and a wrong password shows an error.

### Step 2. Products, search and filters
Add the Product model and routes: list, get one, and admin-only create, update, delete. The list route accepts search, category, minPrice, maxPrice, sort and page. Add a seed script with 30 sample products. Build a home page with product cards, a search box, category and price filters, pagination, and a product detail page.
Check: searching "shoe" shows only matching products, filters work together, and a normal user cannot create a product.

### Step 3. Shopping cart
Build a cart with React Context saved in localStorage: add, remove, change quantity, show the total and an item count in the navbar. Build the cart page.
Check: the cart survives a page refresh and the total is always correct.

### Step 4. Checkout with Stripe
Add an Order model. Add POST /api/checkout, which receives only product ids and quantities, reads the real prices from the database, creates an unpaid Order, and creates a Stripe Checkout Session in test mode. Redirect the user to Stripe. Add POST /api/webhook, which verifies the Stripe signature using the raw request body and marks the order paid when the checkout.session.completed event arrives. Add a success page and a "My orders" page.
Check: pay with Stripe's test card 4242 4242 4242 4242, see the order appear as paid, and confirm that changing the price in the browser does not change what is charged.

### Step 5. Admin dashboard
Build an admin-only area: a table of products with add, edit and delete forms (with an image URL field), edit stock, and a list of all orders where the admin can change the status. Add summary cards for total orders, total revenue and low-stock products.
Check: a normal user who opens the admin URL is sent away, and the server also rejects their API calls.

### Step 6. AI product recommendations (add-on)
Version 1: on the product page, show 4 similar products using simple rules: same category, shared tags, and similar price. Version 2: use an embeddings API to create a vector for each product from its name and description, store it in the Product document, and show the 4 products with the highest cosine similarity, calculated in Node.js. If the AI call fails, fall back to version 1. Add a "Recommended for you" row on the home page based on the user's last viewed or purchased products.
Check: the similar products make sense when you look at five products yourself, and the page still works when the AI key is removed.
