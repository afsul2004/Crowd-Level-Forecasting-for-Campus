import os
import shutil
import sqlite3
import pymysql
import hashlib
import hmac
import secrets
from typing import Optional, Tuple, Any, List, Dict

def generate_password_token(password: str, salt: Optional[str] = None) -> str:
    """Generate a secure salted cryptographic token string for passwords."""
    if not password:
        return ""
    if not salt:
        salt = secrets.token_hex(16)
    hash_val = hashlib.sha256((salt + password).encode("utf-8")).hexdigest()
    return f"token_{salt}${hash_val}"

def verify_password_token(plain_password: str, stored_token: str) -> bool:
    """Verify plain password against stored token with salt."""
    if not stored_token or not plain_password:
        return False
    if stored_token.startswith("token_") and "$" in stored_token:
        try:
            salt_part, hash_val = stored_token.split("$", 1)
            salt = salt_part.replace("token_", "")
            expected_hash = hashlib.sha256((salt + plain_password).encode("utf-8")).hexdigest()
            return hmac.compare_digest(hash_val, expected_hash)
        except Exception:
            return False
    # Fallback to plain text during migration
    return stored_token == plain_password

def migrate_all_passwords_to_tokens(db):
    """
    Ensures every user password in the users table is stored as a secure token.
    If a password is not already prefixed with 'token_', it is converted immediately.
    """
    cur = db.cursor()
    cur.execute("SELECT id, password FROM users")
    rows = cur.fetchall()
    updated_count = 0
    for row in rows:
        user_id = row[0]
        pwd = str(row[1] or "")
        if pwd and not pwd.startswith("token_"):
            token_pwd = generate_password_token(pwd)
            db.execute("UPDATE users SET password = %s WHERE id = %s", (token_pwd, user_id))
            updated_count += 1
    if updated_count > 0:
        db.commit()
        print(f"[Database] Migrated {updated_count} user passwords to secure tokens.")

DB_HOST = os.getenv("DB_HOST", "127.0.0.1")
DB_PORT = int(os.getenv("DB_PORT", "3306"))
DB_USER = os.getenv("DB_USER", "root")
DB_PASSWORD = os.getenv("DB_PASSWORD", "")
DB_NAME = os.getenv("DB_NAME", "crowdlvl")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
BUNDLED_SQLITE_DB_PATH = os.path.join(BASE_DIR, "crowdlvl.db")
SQL_DUMP_PATH = os.path.join(BASE_DIR, "crowdlvl.sql")

if os.getenv("VERCEL") or not os.access(BASE_DIR, os.W_OK):
    SQLITE_DB_PATH = "/tmp/crowdlvl.db"
    if not os.path.exists(SQLITE_DB_PATH) and os.path.exists(BUNDLED_SQLITE_DB_PATH):
        try:
            shutil.copy2(BUNDLED_SQLITE_DB_PATH, SQLITE_DB_PATH)
        except Exception as copy_err:
            print(f"[Database] Could not copy bundled SQLite DB to /tmp: {copy_err}")
else:
    SQLITE_DB_PATH = BUNDLED_SQLITE_DB_PATH

_db_mode = None  # "mysql" or "sqlite"


def get_db_mode() -> str:
    global _db_mode
    if _db_mode is not None:
        return _db_mode

    if os.getenv("VERCEL") and DB_HOST in ("127.0.0.1", "localhost"):
        _db_mode = "sqlite"
        print(f"[Database] Serverless environment detected without external DB_HOST. Using SQLite at '{SQLITE_DB_PATH}'.")
        return "sqlite"

    # Test MySQL connection
    try:
        conn = pymysql.connect(
            host=DB_HOST,
            port=DB_PORT,
            user=DB_USER,
            password=DB_PASSWORD,
            connect_timeout=2
        )
        with conn.cursor() as cur:
            cur.execute(f"CREATE DATABASE IF NOT EXISTS `{DB_NAME}` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci")
        conn.close()
        _db_mode = "mysql"
        print(f"[Database] Successfully connected to MySQL at {DB_HOST}:{DB_PORT}, using database '{DB_NAME}'")
        return "mysql"
    except Exception as e:
        print(f"[Database] MySQL connection failed ({e}). Falling back to SQLite at '{SQLITE_DB_PATH}'.")
        _db_mode = "sqlite"
        return "sqlite"


class DBConnection:
    """Unified wrapper around pymysql and sqlite3 connections."""
    def __init__(self):
        self.mode = get_db_mode()
        if self.mode == "mysql":
            self.conn = pymysql.connect(
                host=DB_HOST,
                port=DB_PORT,
                user=DB_USER,
                password=DB_PASSWORD,
                database=DB_NAME,
                autocommit=True,
                cursorclass=pymysql.cursors.Cursor
            )
        else:
            self.conn = sqlite3.connect(SQLITE_DB_PATH)
            self.conn.row_factory = sqlite3.Row

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        self.close()

    def cursor(self):
        return self.conn.cursor()

    def commit(self):
        self.conn.commit()

    def close(self):
        try:
            self.conn.close()
        except Exception:
            pass

    def execute(self, query: str, params: Optional[Tuple[Any, ...]] = None):
        """Execute a query, adapting parameter placeholder (%s vs ?) based on mode."""
        cur = self.conn.cursor()
        if self.mode == "sqlite":
            query = query.replace("%s", "?")
            cur.execute(query, params or ())
        else:
            cur.execute(query, params or ())
        return cur


def init_db():
    """Ensure all required tables and user_route_details exist, populated from crowdlvl.sql if empty."""
    mode = get_db_mode()
    with DBConnection() as db:
        cur = db.cursor()

        if mode == "mysql":
            # 1. busschedules
            cur.execute("""
                CREATE TABLE IF NOT EXISTS `busschedules` (
                    `Id` int(11) NOT NULL AUTO_INCREMENT,
                    `Bus_Route` varchar(200) DEFAULT NULL,
                    `Depature_Time` varchar(50) DEFAULT NULL,
                    `Operating_Days` varchar(50) DEFAULT NULL,
                    PRIMARY KEY (`Id`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
            """)

            # 2. managebus
            cur.execute("""
                CREATE TABLE IF NOT EXISTS `managebus` (
                    `Id` int(11) NOT NULL AUTO_INCREMENT,
                    `Route_Name` varchar(50) DEFAULT NULL,
                    `Orgin` varchar(50) DEFAULT NULL,
                    `Destination` varchar(50) DEFAULT NULL,
                    `StoppingPoint` varchar(200) DEFAULT NULL,
                    `Capacity` int(11) DEFAULT NULL,
                    `Status` varchar(50) DEFAULT NULL,
                    PRIMARY KEY (`Id`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
            """)

            # 3. users
            cur.execute("""
                CREATE TABLE IF NOT EXISTS `users` (
                    `id` int(11) NOT NULL AUTO_INCREMENT,
                    `username` varchar(50) NOT NULL,
                    `email` varchar(100) NOT NULL UNIQUE,
                    `password` varchar(255) NOT NULL,
                    `role` varchar(25) DEFAULT 'student',
                    `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    `Allocated_Bus` varchar(50) DEFAULT NULL,
                    PRIMARY KEY (`id`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
            """)

            # 4. user_route_details
            cur.execute("""
                CREATE TABLE IF NOT EXISTS `user_route_details` (
                    `user_id` int(11) NOT NULL DEFAULT 0,
                    `user_name` varchar(50) NOT NULL,
                    `email` varchar(100) NOT NULL,
                    `role` varchar(25) DEFAULT 'student',
                    `Allocated_Bus` varchar(50) DEFAULT NULL,
                    `Orgin` varchar(50) DEFAULT NULL,
                    `Destination` varchar(50) DEFAULT NULL,
                    `StoppingPoint` varchar(200) DEFAULT NULL,
                    `Capacity` int(11) DEFAULT NULL,
                    `Status` varchar(50) DEFAULT NULL,
                    `Depature_Time` varchar(50) DEFAULT NULL,
                    `Operating_Days` varchar(50) DEFAULT NULL
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
            """)

            # 5. prediction_history
            cur.execute("""
                CREATE TABLE IF NOT EXISTS `prediction_history` (
                    `id` int(11) NOT NULL AUTO_INCREMENT,
                    `user_email` varchar(100) DEFAULT NULL,
                    `user_name` varchar(50) DEFAULT NULL,
                    `route_name` varchar(100) NOT NULL,
                    `travel_date` varchar(50) NOT NULL,
                    `departure_time` varchar(50) NOT NULL,
                    `crowd_level` varchar(50) NOT NULL,
                    `occupancy_rate` float DEFAULT 0.0,
                    `predicted_passengers` int(11) DEFAULT 0,
                    `capacity` int(11) DEFAULT 50,
                    `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    PRIMARY KEY (`id`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
            """)

            # Seed default users if empty
            cur.execute("SELECT COUNT(*) FROM `users`")
            if cur.fetchone()[0] == 0:
                cur.execute("""
                    INSERT INTO `users` (`id`, `username`, `email`, `password`, `role`, `created_at`, `Allocated_Bus`) VALUES
                    (1, 'Admin', 'admin123@gmail.com', 'admin@123', 'admin', '2026-11-12 10:48:22', 'Route A1 Kumbakonam'),
                    (2, 'Afsal', 'afsal123@gmail.com', 'afsal@1234', 'student', '2026-11-12 10:48:57', 'Route A2 Swamimalai'),
                    (3, 'sandy', 'sandy123@gmail.com', 'sandy123', 'student', '2026-11-16 05:51:02', 'Route B1 Yaravancheri');
                """)

            # Seed default managebus if empty
            cur.execute("SELECT COUNT(*) FROM `managebus`")
            if cur.fetchone()[0] == 0:
                cur.execute("""
                    INSERT INTO `managebus` (`Id`, `Route_Name`, `Orgin`, `Destination`, `StoppingPoint`, `Capacity`, `Status`) VALUES
                    (1, 'Route A1 Kumbakonam', 'Kovilacheri', 'Kumbakonam', 'Karupur, Palakarai, 4ways road, Railwaystation, Mahamaham', 50, 'Active'),
                    (2, 'Route A2 Swamimalai', 'Kovilacheri', 'Swamimalai', 'Melacauvery, Kottaiyur, Puliyancheri, Burajapuram, Swamimalai', 40, 'Active'),
                    (3, 'Route B1 Yaravancheri', 'Kovilacheri', 'Yaravancheri', 'Settimandabam, sakkottai, NatchiyarKovil , Mathur, Yaravancheri', 35, 'Active'),
                    (4, 'Route B2 Thanjavur', 'Kovilacheri', 'Thanjavur', 'Papanasam, Pandaravada, Valoothoor, Ayyampettai, Thanjavur', 55, 'Active'),
                    (5, 'Route B3 Annakarai', 'Kovilacheri', 'Annakarai', 'Cholapuram, Thiruvaipadi, Thirupanathal, Thathuvancheri, Annakarai', 45, 'Active'),
                    (7, 'All Route', 'Kovilacheri', '-', '-', 55, 'Maintenance'),
                    (8, 'All Route', 'Kovilacheri', '-', '-', 55, 'Maintenance');
                """)

            # Seed default busschedules if empty
            cur.execute("SELECT COUNT(*) FROM `busschedules`")
            if cur.fetchone()[0] == 0:
                cur.execute("""
                    INSERT INTO `busschedules` (`Id`, `Bus_Route`, `Depature_Time`, `Operating_Days`) VALUES
                    (1, 'Route A1 Kumbakonam', '7:00 AM', 'Mon-Fri'),
                    (2, 'Route A1 Kumbakonam', '8:00 AM', 'Mon-Fri'),
                    (3, 'Route A1 Kumbakonam', '9:00 AM', 'Daily'),
                    (4, 'Route A1 Kumbakonam', '1:45 PM', 'Daily'),
                    (5, 'Route A1 Kumbakonam', '2:30 PM', 'Mon-Fri'),
                    (6, 'Route A2 Swamimalai', '7:00 AM', 'Mon-Fri'),
                    (7, 'Route A2 Swamimalai', '8:00 AM', 'Mon-Fri'),
                    (8, 'Route A2 Swamimalai', '9:00 AM', 'Daily'),
                    (9, 'Route A2 Swamimalai', '1:45 PM', 'Daily'),
                    (10, 'Route A2 Swamimalai', '2:30 PM', 'Mon-Fri'),
                    (11, 'Route B1 Yaravancheri', '7:00 AM', 'Mon-Fri'),
                    (12, 'Route B1 Yaravancheri', '8:00 AM', 'Mon-Fri'),
                    (13, 'Route B1 Yaravancheri', '9:00 AM', 'Daily'),
                    (14, 'Route B1 Yaravancheri', '1:45 PM', 'Daily'),
                    (15, 'Route B1 Yaravancheri', '2:30PM', 'Mon-Fri'),
                    (16, 'Route B2 Thanjavur', '7:00 AM', 'Mon-Fri'),
                    (17, 'Route B2 Thanjavur', '8:00 AM', 'Mon-Fri'),
                    (18, 'Route B2 Thanjavur', '9:00 AM', 'Daily'),
                    (19, 'Route B2 Thanjavur', '1:45 PM', 'Daily'),
                    (20, 'Route B2 Thanjavur', '2:30 PM', 'Mon-Fri'),
                    (21, 'Route B3 Annakarai', '7:00 AM', 'Mon-Fri'),
                    (22, 'Route B3 Annakarai', '8:00 AM', 'Mon-Fri'),
                    (23, 'Route B3 Annakarai', '9:00 AM', 'Daily'),
                    (24, 'Route B3 Annakarai', '1:45 PM', 'Daily'),
                    (25, 'Route B3 Annakarai', '2:00 PM', 'Mon-Fri');
                """)

            # Clean whitespace / newlines in schedules
            cur.execute("UPDATE `busschedules` SET `Bus_Route` = TRIM(REPLACE(REPLACE(`Bus_Route`, '\r', ''), '\n', ''))")

        else:
            # SQLite setup
            cur.execute("""
                CREATE TABLE IF NOT EXISTS busschedules (
                    Id INTEGER PRIMARY KEY AUTOINCREMENT,
                    Bus_Route TEXT,
                    Depature_Time TEXT,
                    Operating_Days TEXT
                );
            """)
            cur.execute("""
                CREATE TABLE IF NOT EXISTS managebus (
                    Id INTEGER PRIMARY KEY AUTOINCREMENT,
                    Route_Name TEXT,
                    Orgin TEXT,
                    Destination TEXT,
                    StoppingPoint TEXT,
                    Capacity INTEGER,
                    Status TEXT
                );
            """)
            cur.execute("""
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE,
                    password TEXT NOT NULL,
                    role TEXT DEFAULT 'student',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    Allocated_Bus TEXT
                );
            """)
            cur.execute("""
                CREATE TABLE IF NOT EXISTS user_route_details (
                    user_id INTEGER DEFAULT 0,
                    user_name TEXT,
                    email TEXT,
                    role TEXT,
                    Allocated_Bus TEXT,
                    Orgin TEXT,
                    Destination TEXT,
                    StoppingPoint TEXT,
                    Capacity INTEGER,
                    Status TEXT,
                    Depature_Time TEXT,
                    Operating_Days TEXT
                );
            """)
            cur.execute("""
                CREATE TABLE IF NOT EXISTS prediction_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_email TEXT,
                    user_name TEXT,
                    route_name TEXT NOT NULL,
                    travel_date TEXT NOT NULL,
                    departure_time TEXT NOT NULL,
                    crowd_level TEXT NOT NULL,
                    occupancy_rate REAL DEFAULT 0.0,
                    predicted_passengers INTEGER DEFAULT 0,
                    capacity INTEGER DEFAULT 50,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            """)

            cur.execute("SELECT COUNT(*) FROM users")
            if cur.fetchone()[0] == 0:
                cur.execute("""
                    INSERT INTO users (id, username, email, password, role, created_at, Allocated_Bus) VALUES
                    (1, 'Admin', 'admin123@gmail.com', 'admin@123', 'admin', '2026-11-12 10:48:22', 'Route A1 Kumbakonam'),
                    (2, 'Afsal', 'afsal123@gmail.com', 'afsal@1234', 'student', '2026-11-12 10:48:57', 'Route A2 Swamimalai'),
                    (3, 'sandy', 'sandy123@gmail.com', 'sandy123', 'student', '2026-11-16 05:51:02', 'Route B1 Yaravancheri');
                """)
                cur.execute("""
                    INSERT INTO managebus (Id, Route_Name, Orgin, Destination, StoppingPoint, Capacity, Status) VALUES
                    (1, 'Route A1 Kumbakonam', 'Kovilacheri', 'Kumbakonam', 'Karupur, Palakarai, 4ways road, Railwaystation, Mahamaham', 50, 'Active'),
                    (2, 'Route A2 Swamimalai', 'Kovilacheri', 'Swamimalai', 'Melacauvery, Kottaiyur, Puliyancheri, Burajapuram, Swamimalai', 40, 'Active'),
                    (3, 'Route B1 Yaravancheri', 'Kovilacheri', 'Yaravancheri', 'Settimandabam, sakkottai, NatchiyarKovil , Mathur, Yaravancheri', 35, 'Active'),
                    (4, 'Route B2 Thanjavur', 'Kovilacheri', 'Thanjavur', 'Papanasam, Pandaravada, Valoothoor, Ayyampettai, Thanjavur', 55, 'Active'),
                    (5, 'Route B3 Annakarai', 'Kovilacheri', 'Annakarai', 'Cholapuram, Thiruvaipadi, Thirupanathal, Thathuvancheri, Annakarai', 45, 'Active'),
                    (7, 'All Route', 'Kovilacheri', '-', '-', 55, 'Maintenance'),
                    (8, 'All Route', 'Kovilacheri', '-', '-', 55, 'Maintenance');
                """)
                cur.execute("""
                    INSERT INTO busschedules (Id, Bus_Route, Depature_Time, Operating_Days) VALUES
                    (1, 'Route A1 Kumbakonam', '7:00 AM', 'Mon-Fri'),
                    (2, 'Route A1 Kumbakonam', '8:00 AM', 'Mon-Fri'),
                    (3, 'Route A1 Kumbakonam', '9:00 AM', 'Daily'),
                    (4, 'Route A1 Kumbakonam', '1:45 PM', 'Daily'),
                    (5, 'Route A1 Kumbakonam', '2:30 PM', 'Mon-Fri'),
                    (6, 'Route A2 Swamimalai', '7:00 AM', 'Mon-Fri'),
                    (7, 'Route A2 Swamimalai', '8:00 AM', 'Mon-Fri'),
                    (8, 'Route A2 Swamimalai', '9:00 AM', 'Daily'),
                    (9, 'Route A2 Swamimalai', '1:45 PM', 'Daily'),
                    (10, 'Route A2 Swamimalai', '2:30 PM', 'Mon-Fri'),
                    (11, 'Route B1 Yaravancheri', '7:00 AM', 'Mon-Fri'),
                    (12, 'Route B1 Yaravancheri', '8:00 AM', 'Mon-Fri'),
                    (13, 'Route B1 Yaravancheri', '9:00 AM', 'Daily'),
                    (14, 'Route B1 Yaravancheri', '1:45 PM', 'Daily'),
                    (15, 'Route B1 Yaravancheri', '2:30PM', 'Mon-Fri'),
                    (16, 'Route B2 Thanjavur', '7:00 AM', 'Mon-Fri'),
                    (17, 'Route B2 Thanjavur', '8:00 AM', 'Mon-Fri'),
                    (18, 'Route B2 Thanjavur', '9:00 AM', 'Daily'),
                    (19, 'Route B2 Thanjavur', '1:45 PM', 'Daily'),
                    (20, 'Route B2 Thanjavur', '2:30 PM', 'Mon-Fri'),
                    (21, 'Route B3 Annakarai', '7:00 AM', 'Mon-Fri'),
                    (22, 'Route B3 Annakarai', '8:00 AM', 'Mon-Fri'),
                    (23, 'Route B3 Annakarai', '9:00 AM', 'Daily'),
                    (24, 'Route B3 Annakarai', '1:45 PM', 'Daily'),
                    (25, 'Route B3 Annakarai', '2:00 PM', 'Mon-Fri');
                """)
                db.commit()

        # Migrate existing passwords to secure tokens
        migrate_all_passwords_to_tokens(db)

        # Perform initial sync of user_route_details
        sync_user_route_details(db)
        print("[Database] Schema initialized and user_route_details synchronized.")


def sync_user_route_details(db_conn: Optional[DBConnection] = None):
    """
    Synchronizes the user_route_details table by joining:
    users u
    LEFT JOIN managebus m ON TRIM(u.Allocated_Bus) = TRIM(m.Route_Name)
    LEFT JOIN busschedules s ON TRIM(m.Route_Name) = TRIM(s.Bus_Route)
    
    This ensures user_route_details is ALWAYS up-to-date whenever any user,
    route, or schedule is created, modified, or deleted.
    """
    def _do_sync(conn: DBConnection):
        cur = conn.cursor()
        cur.execute("DELETE FROM user_route_details")
        cur.execute("""
            INSERT INTO user_route_details (
                user_id, user_name, email, role, Allocated_Bus,
                Orgin, Destination, StoppingPoint, Capacity, Status,
                Depature_Time, Operating_Days
            )
            SELECT 
                u.id AS user_id,
                u.username AS user_name,
                u.email AS email,
                u.role AS role,
                u.Allocated_Bus AS Allocated_Bus,
                m.Orgin AS Orgin,
                m.Destination AS Destination,
                m.StoppingPoint AS StoppingPoint,
                m.Capacity AS Capacity,
                m.Status AS Status,
                s.Depature_Time AS Depature_Time,
                s.Operating_Days AS Operating_Days
            FROM users u
            LEFT JOIN managebus m ON TRIM(u.Allocated_Bus) = TRIM(m.Route_Name)
            LEFT JOIN busschedules s ON TRIM(m.Route_Name) = TRIM(s.Bus_Route)
        """)
        conn.commit()

    if db_conn is not None:
        _do_sync(db_conn)
    else:
        with DBConnection() as conn:
            _do_sync(conn)


def get_user_route_details_rows() -> List[List[Any]]:
    """Returns all rows from user_route_details formatted as lists of 12 elements."""
    with DBConnection() as db:
        sync_user_route_details(db)
        cur = db.execute("""
            SELECT 
                user_id, user_name, email, role, Allocated_Bus,
                Orgin, Destination, StoppingPoint, Capacity, Status,
                Depature_Time, Operating_Days
            FROM user_route_details
            ORDER BY user_id ASC
        """)
        rows = cur.fetchall()
        # Convert row objects/tuples into plain lists
        result = []
        for r in rows:
            result.append([
                r[0], r[1], r[2], r[3], r[4],
                r[5], r[6], r[7], r[8], r[9],
                r[10], r[11]
            ])
        return result


def get_all_bus_routes_rows() -> List[List[Any]]:
    """Returns all rows from managebus formatted as lists: [Id, Route_Name, Orgin, Destination, StoppingPoint, Capacity, Status]."""
    with DBConnection() as db:
        cur = db.execute("""
            SELECT Id, Route_Name, Orgin, Destination, StoppingPoint, Capacity, Status
            FROM managebus
            ORDER BY Id ASC
        """)
        rows = cur.fetchall()
        result = []
        for r in rows:
            result.append([r[0], r[1], r[2], r[3], r[4], r[5], r[6]])
        return result


def get_all_bus_schedules_rows() -> List[List[Any]]:
    """Returns all rows from busschedules formatted as lists: [Id, Bus_Route, Depature_Time, Operating_Days]."""
    with DBConnection() as db:
        cur = db.execute("""
            SELECT Id, Bus_Route, Depature_Time, Operating_Days
            FROM busschedules
            ORDER BY Id ASC
        """)
        rows = cur.fetchall()
        result = []
        for r in rows:
            result.append([r[0], r[1], r[2], r[3]])
        return result


def save_prediction_history(
    user_email: Optional[str],
    user_name: Optional[str],
    route_name: str,
    travel_date: str,
    departure_time: str,
    crowd_level: str,
    occupancy_rate: float,
    predicted_passengers: int,
    capacity: int
) -> int:
    """Saves a crowd level prediction into the database and returns the new ID."""
    with DBConnection() as db:
        cur = db.execute("""
            INSERT INTO prediction_history (
                user_email, user_name, route_name, travel_date,
                departure_time, crowd_level, occupancy_rate,
                predicted_passengers, capacity
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        """, (
            user_email, user_name, route_name, travel_date,
            departure_time, crowd_level, occupancy_rate,
            predicted_passengers, capacity
        ))
        db.commit()
        return cur.lastrowid or 1


def get_prediction_history_rows(user_email: Optional[str] = None) -> List[Dict[str, Any]]:
    """Returns all prediction history records, optionally filtered by user_email."""
    with DBConnection() as db:
        if user_email:
            cur = db.execute("""
                SELECT id, user_email, user_name, route_name, travel_date,
                       departure_time, crowd_level, occupancy_rate,
                       predicted_passengers, capacity, created_at
                FROM prediction_history
                WHERE LOWER(user_email) = %s
                ORDER BY id DESC
            """, (user_email.strip().lower(),))
        else:
            cur = db.execute("""
                SELECT id, user_email, user_name, route_name, travel_date,
                       departure_time, crowd_level, occupancy_rate,
                       predicted_passengers, capacity, created_at
                FROM prediction_history
                ORDER BY id DESC
            """)
        rows = cur.fetchall()
        result = []
        for r in rows:
            result.append({
                "id": r[0],
                "user_email": r[1],
                "user_name": r[2],
                "route": r[3],
                "date": r[4],
                "time": r[5],
                "status": r[6],
                "occupancy_rate": r[7],
                "predicted_passengers": r[8],
                "capacity": r[9],
                "created_at": str(r[10]) if r[10] else ""
            })
        return result
