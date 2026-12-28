# 🍲 ANNAM — Surplus Food Donation & Redistribution Platform

**ANNAM** is a full-stack web application designed to reduce food waste and fight hunger by connecting food donors (restaurants, event organizers, individuals) with NGOs and delivery volunteers in real time.

---

## ✨ Key Features

- **Role-Based Authentication & Access:** Separate portals and workflows for **Donors**, **NGOs**, **Volunteers**, and **Admins**.
- **Donor Dashboard:** Post surplus food listings with serving counts, food details, and track donation status.
- **NGO Feed:** Browse live available food donations, claim servings, and submit pickup requests.
- **Volunteer Tasks:** View assigned pickup and delivery tasks and update real-time transit status.
- **Admin Overview:** Monitor platform-wide users, active food listings, donation requests, and system metrics.
- **Live Status Timeline:** End-to-end tracking (`PENDING` → `ACCEPTED` → `PICKED_UP` → `DELIVERED`) with status history logs and food safety guidelines.

---

## 🛠️ Tech Stack

### **Frontend**
- **Framework:** React (Vite)
- **Styling:** Tailwind CSS, PostCSS
- **HTTP Client:** Axios
- **State Management:** React Context API (`AuthContext`)

### **Backend**
- **Runtime & Framework:** Node.js, Express.js
- **Database:** PostgreSQL
- **Authentication:** JWT & Custom Auth Middleware

---

## 📁 Project Structure

```text
ANNAM-project/
├── backend/
│   ├── src/
│   │   ├── config/        # PostgreSQL connection & auto-table migrations (db.js)
│   │   ├── controllers/   # Auth and food listing business logic
│   │   ├── middleware/    # JWT authentication & role verification
│   │   ├── routes/        # API endpoints (authRoutes, listingRoutes)
│   │   └── server.js      # Express server entry point
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── public/            # Static icons & brand assets
│   ├── src/
│   │   ├── api/           # Axios client configuration
│   │   ├── components/    # Reusable UI (Navbar, FoodCard, TimelineModal, SafetyBanner)
│   │   ├── context/       # Global authentication context
│   │   └── pages/         # Role-based views (Admin, Auth, Donor, NGO, Volunteer)
│   ├── tailwind.config.js
│   └── package.json
└── .gitignore
```

---

## 🚀 Getting Started (Local Setup)

### 1. Clone the Repository
```bash
git clone https://github.com
cd internship-project
```

### 2. Backend Setup
```bash
cd backend
npm install
```
Create a `.env` file inside the `backend/` folder based on `.env.example` and add your credentials:
```env
PORT=5000
DATABASE_URL=your_postgresql_connection_string
JWT_SECRET=your_jwt_secret_key
```
Start the backend server:
```bash
npm start
```

### 3. Frontend Setup
Open a new terminal and run:
```bash
cd frontend
npm install
npm run dev
```

---

## 👨‍💻 Author
- **Rithin Kumar** — [GitHub](https://github.com)
