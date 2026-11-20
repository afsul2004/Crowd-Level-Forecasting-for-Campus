# 🚌 Campus Crowd Level Forecasting & Smart Fleet Management System

An AI-powered, full-stack campus transit and crowd level forecasting web application built with **React (Vite)** and **FastAPI (Python)**.

---

## 📌 Features

- **AI Bus Crowd Forecasting**: Predicts bus occupancy and passenger congestion based on historical data, time slots, and travel routes.
- **Live Fleet GIS & Corridor Tracking**: Real-time Leaflet map showing automated bus corridors, geofenced stops, and live bus positions.
- **Role-Based Access Control**:
  - **Student Portal**: Live bus route monitoring, crowd predictions, journey tracking, personalized profile editing, and prediction history.
  - **Administrator Portal**: Real-time fleet command, route management, scheduling, crowd analytics, passenger records, and user management.
- **Secure Password Storage**: Passwords are cryptographically tokenized and salted (no plain text passwords).
- **Direct Password Reset**: Simplified password reset using registered email and confirmation matching.
- **Hybrid Database Architecture**: Automatically supports MySQL with an automatic fallback to SQLite (`crowdlvl.db`).

---

## 🛠️ Tech Stack

- **Frontend**: React 19, Vite, React Router DOM, Leaflet, Lucide Icons, CSS3 Modern Themes
- **Backend**: Python 3, FastAPI, Uvicorn, PyMySQL, SQLite3, Scikit-learn / Linear Regression Model
- **Database**: SQLite (default zero-config fallback) or MySQL

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Python](https://www.python.org/) (v3.10+)
- [Git](https://git-scm.com/)

---

### Installation & Setup

#### 1. Clone the repository
```bash
git clone https://github.com/<your-username>/crowd-level-forecasting-campus.git
cd crowd-level-forecasting-campus
```

#### 2. Backend Setup
```bash
cd backend
python -m venv venv

# Windows
.\venv\Scripts\activate

# macOS / Linux
source venv/bin/activate

pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```
The FastAPI backend server runs at `http://127.0.0.1:8000`. Swagger API documentation is available at `http://127.0.0.1:8000/docs`.

#### 3. Frontend Setup
In a new terminal window:
```bash
cd frontend
npm install
npm run dev
```
The Vite development server runs at `http://localhost:5175`.

---

## 👥 Demo Credentials

| Role | Email | Password | Allocated Route |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin123@gmail.com` | `admin@123` | All Fleet Routes |
| **Student (Afsal)** | `afsal123@gmail.com` | `afsal@1234` | Route A2 Swamimalai |
| **Student (Sandy)** | `sandy123@gmail.com` | `sandy123` | Route B1 Yaravancheri |
| **Student (Paramesh)** | `paramesh123@gmail.com` | `paramesh@123` | Route B2 Thanjavur |
| **Student (Nafil)** | `nafil123@gmail.com` | `nafiil@123` | Route A1 Kumbakonam |

---

## 📁 Project Structure

```
├── backend/
│   ├── main.py               # FastAPI backend endpoints & AI logic
│   ├── database.py           # Database connection, schemas, and password tokenization
│   ├── crowdlvl.db           # SQLite database
│   ├── crowdlvl.sql          # MySQL dump script
│   └── requirements.txt      # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── Admin/            # Admin portal pages
│   │   ├── components/       # Shared UI components (Sidebar, etc.)
│   │   ├── App.jsx           # App routes and configuration
│   │   ├── LiveTracking.jsx  # Live GPS Fleet Corridor & Student Tracking
│   │   ├── Crowdprediction.jsx # Bus crowd prediction form
│   │   ├── Predictionhistory.jsx # Prediction logs
│   │   ├── Forgetpass.jsx    # Password recovery
│   │   └── Loginpage.jsx     # User authentication
│   ├── package.json
│   └── vite.config.js
├── .gitignore
├── start_all.bat             # One-click launcher for Windows
└── README.md
```

---

## 📄 License
This project is for educational and campus transit forecasting purposes.
