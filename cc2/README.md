# Culture Connect

Culture Connect is a full-stack web application for exploring the cultural heritage of Karnataka. Users can discover destinations, contribute new places, upload photos, write reviews, and bookmark their favourite locations. Vendors can add shops and products, while admins manage approvals and user activities.

## Features

### User

* Register and login
* Explore cultural destinations
* Add new destinations
* Edit your own places
* Upload and manage photos
* Rate places, shops, and items
* Bookmark favourite places

### Vendor

* Add shops to destinations
* Add and manage products
* Edit or delete shops and items
* View your contributions

### Admin

* Approve or reject destinations
* Approve or reject shops
* Manage users and roles
* Feature destinations

## Tech Stack

**Frontend**

* HTML
* CSS
* JavaScript

**Backend**

* Node.js (built using the native `http` module)
* MySQL
* JWT Authentication

**Libraries**

* mysql2
* bcryptjs
* jsonwebtoken
* dotenv
* slugify

## Project Structure

```text
cc2/
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── lib/
│   ├── routes/
│   ├── schema.sql
│   └── server.js
│
└── frontend/
    ├── css/
    ├── js/
    ├── pages/
    └── index.html
```

## Setup

1. Import the database.

```bash
mysql -u root -p < backend/schema.sql
```

2. Update the database configuration in `.env`.

3. Install dependencies.

```bash
cd backend
npm install
```

4. Start the server.

```bash
npm start
```

5. Open the application in your browser.

```
http://localhost:5000
```

## Main Functionalities

* User authentication
* Role-based access control
* Destination management
* Shop and product management
* Reviews and ratings
* Bookmark system
* Image uploads
* Admin approval workflow
* Responsive design with dark/light mode

## Note

This project does not use Express. The backend is built using Node.js's native `http` module with a custom router, middleware, body parser, multipart parser, static file server, and rate limiter.
