NOVA — LABORATORY WORK №3 (BACKEND WEB APPLICATION)
===================================================

Implemented using Variant A from Lab 3: Node.js + Express + MongoDB (Mongoose).

WHAT IS INCLUDED
----------------
* MongoDB collections/models: products, product_properties, product_images,
  categories, users, feedback, user_sessions, user_actions, carts.
* Product/category relation via Product.category_id (reference to Category).
* Express REST API, Zod server validation, bcrypt password hashing.
* Server-side sessions stored in MongoDB (connect-mongo), HttpOnly cookie.
* Registration, login, logout, profile update, password change.
* Feedback linked to the authenticated user; feedback list in account.
* Search by product name and description.
* User action log, session search history, last five viewed products and cart.
* User cart in localStorage and synchronization to MongoDB after login.
* Admin panel: create/edit/delete products, sort products, change user roles,
  moderate feedback status.
* Three-slide homepage slider with arrows, dots and autoplay.
* Privacy policy page opens separately and includes a downloadable TXT copy.

REQUIREMENTS
------------
Node.js 18+ and MongoDB 6+ (local MongoDB service or MongoDB Atlas).

START
-----
1. Unzip the archive.
2. Open a terminal in the project folder.
3. Install dependencies:
     npm install
4. Copy .env.example to .env and edit SESSION_SECRET.
5. Make sure MongoDB is running and MONGODB_URI is correct.
6. (Optional) Set ADMIN_EMAIL and ADMIN_PASSWORD in .env to create the
   first admin user. Change the example password before use.
7. Start:
     npm start
8. Open:
     http://localhost:3000

Do not open index.html directly using file://. The frontend calls /api routes,
so use the Express server URL.

API ROUTES
----------
POST   /api/register
POST   /api/login
POST   /api/logout
GET    /api/profile
PUT    /api/profile
PUT    /api/password
POST   /api/feedback
GET    /api/feedback
GET    /api/search?q=...
GET    /api/actions
GET    /api/cart
PUT    /api/cart
GET    /api/admin/products
POST   /api/admin/products
PUT    /api/admin/products/:id
DELETE /api/admin/products/:id
GET    /api/admin/users
PATCH  /api/admin/users/:id/role
GET    /api/admin/feedback
PATCH  /api/admin/feedback/:id

DATABASE
--------
MongoDB database name: nova_shop.
Collections are created automatically by Mongoose when the server starts.
The initial product catalogue and three categories are seeded automatically.
Passwords are stored as bcrypt hashes; session documents are stored separately.
The Cart collection links the saved cart to a user.

TESTING CHECKLIST
-----------------
1. Register a user; try a duplicate email and a password shorter than 8 chars.
2. Log out and log in with the registered credentials.
3. Edit the profile and change the password.
4. Send feedback; check it in the account.
5. Search for "пальто" in the catalog.
6. Add products to cart, log in, then check cart sync and account.
7. Open /api/health and verify database="connected".
8. Log in using the admin account and open account.html -> admin panel.
9. Add, edit and delete a product; change feedback status.
10. Open the privacy page and download the TXT policy.

NOTE
----
This is an educational project. Configure a strong secret, secure cookies,
HTTPS, a real operator privacy policy, CSRF protection and production
MongoDB credentials before deploying publicly. The admin account is created
only when ADMIN_EMAIL and ADMIN_PASSWORD are set and the email is not present.


UPDATE — NOVA ACCOUNT AND CART UI
---------------------------------
* Fixed account profile loading: the previous account.js declared load logic
  but did not invoke the async initializer. It now runs when account.html loads.
* The account page loads the authenticated user's name, email and phone from
  GET /api/profile and shows clear status feedback if the request fails.
* Profile changes update the welcome text and avatar initial immediately.
* Refreshed account layout and cart styling while retaining the existing
  API endpoints, form names, database models and existing pages.
* To test, start MongoDB, run npm install, configure .env, run npm start,
  then open http://localhost:3000/account.html after logging in.
* Do not open account.html using file://; the page requires the Express API
  and the login session cookie.


UPDATE — LIVE PRODUCT PRICES FROM MONGODB
----------------------------------------
The catalog now requests GET /api/products from the Express backend with
cache disabled. Product cards (name, description, image and price) are built
from the current Product documents in the nova_shop database. The previous
catalog.html had hard-coded product prices, so edits in MongoDB Compass could
not appear on the website. Cart prices are refreshed from the product API
when the cart page opens. Restart the Node server after replacing the files,
then hard-refresh the browser (Ctrl+F5).
