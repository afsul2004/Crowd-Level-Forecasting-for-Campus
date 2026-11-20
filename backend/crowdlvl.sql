-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Nov 17, 2026 at 07:24 AM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `crowdlvl`
--

-- --------------------------------------------------------

--
-- Table structure for table `busschedules`
--

CREATE TABLE `busschedules` (
  `Id` int(11) NOT NULL,
  `Bus_Route` varchar(200) DEFAULT NULL,
  `Depature_Time` varchar(50) DEFAULT NULL,
  `Operating_Days` varchar(50) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `busschedules`
--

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
(12, 'Route B1 Yaravancheri\r\n', '8:00 AM', 'Mon-Fri'),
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

-- --------------------------------------------------------

--
-- Table structure for table `managebus`
--

CREATE TABLE `managebus` (
  `Id` int(11) NOT NULL,
  `Route_Name` varchar(50) DEFAULT NULL,
  `Orgin` varchar(50) DEFAULT NULL,
  `Destination` varchar(50) DEFAULT NULL,
  `StoppingPoint` varchar(200) DEFAULT NULL,
  `Capacity` int(11) DEFAULT NULL,
  `Status` varchar(50) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `managebus`
--

INSERT INTO `managebus` (`Id`, `Route_Name`, `Orgin`, `Destination`, `StoppingPoint`, `Capacity`, `Status`) VALUES
(1, 'Route A1 Kumbakonam', 'Kovilacheri', 'Kumbakonam', 'Karupur, Palakarai, 4ways road, Railwaystation, Mahamaham', 50, 'Active'),
(2, 'Route A2 Swamimalai', 'Kovilacheri', 'Swamimalai', 'Melacauvery, Kottaiyur, Puliyancheri, Burajapuram, Swamimalai', 40, 'Active'),
(3, 'Route B1 Yaravancheri', 'Kovilacheri', 'Yaravancheri', 'Settimandabam, sakkottai, NatchiyarKovil , Mathur, Yaravancheri', 35, 'Active'),
(4, 'Route B2 Thanjavur', 'Kovilacheri', 'Thanjavur', 'Papanasam, Pandaravada, Valoothoor, Ayyampettai, Thanjavur', 55, 'Active'),
(5, 'Route B3 Annakarai', 'Kovilacheri', 'Annakarai', 'Cholapuram, Thiruvaipadi, Thirupanathal, Thathuvancheri, Annakarai', 45, 'Active'),
(7, 'All Route', 'Kovilacheri', '-', '-', 55, 'Maintenance'),
(8, 'All Route', 'Kovilacheri', '-', '-', 55, 'Maintenance');

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` int(11) NOT NULL,
  `username` varchar(50) NOT NULL,
  `email` varchar(100) NOT NULL,
  `password` varchar(255) NOT NULL,
  `role` varchar(25) DEFAULT 'student',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `Allocated_Bus` varchar(50) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `username`, `email`, `password`, `role`, `created_at`, `Allocated_Bus`) VALUES
(1, 'Admin', 'admin123@gmail.com', 'admin@123', 'admin', '2026-11-12 10:48:22', 'Route A1 Kumbakonam'),
(2, 'Afsal', 'afsal123@gmail.com', 'afsal@1234', 'student', '2026-11-12 10:48:57', 'Route A2 Swamimalai'),
(3, 'sandy', 'sandy123@gmail.com', 'sandy123', 'student', '2026-11-16 05:51:02', 'Route B1 Yaravancheri');

-- --------------------------------------------------------

--
-- Table structure for table `user_route_details`
--

CREATE TABLE `user_route_details` (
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

--
-- Dumping data for table `user_route_details`
--

INSERT INTO `user_route_details` (`user_id`, `user_name`, `email`, `role`, `Allocated_Bus`, `Orgin`, `Destination`, `StoppingPoint`, `Capacity`, `Status`, `Depature_Time`, `Operating_Days`) VALUES
(1, 'Admin', 'admin123@gmail.com', 'admin', 'Route A1 Kumbakonam', 'Kovilacheri', 'Kumbakonam', 'Karupur, Palakarai, 4ways road, Railwaystation, Mahamaham', 50, 'Active', '7:00 AM', 'Mon-Fri'),
(1, 'Admin', 'admin123@gmail.com', 'admin', 'Route A1 Kumbakonam', 'Kovilacheri', 'Kumbakonam', 'Karupur, Palakarai, 4ways road, Railwaystation, Mahamaham', 50, 'Active', '8:00 AM', 'Mon-Fri'),
(1, 'Admin', 'admin123@gmail.com', 'admin', 'Route A1 Kumbakonam', 'Kovilacheri', 'Kumbakonam', 'Karupur, Palakarai, 4ways road, Railwaystation, Mahamaham', 50, 'Active', '9:00 AM', 'Daily'),
(1, 'Admin', 'admin123@gmail.com', 'admin', 'Route A1 Kumbakonam', 'Kovilacheri', 'Kumbakonam', 'Karupur, Palakarai, 4ways road, Railwaystation, Mahamaham', 50, 'Active', '1:45 PM', 'Daily'),
(1, 'Admin', 'admin123@gmail.com', 'admin', 'Route A1 Kumbakonam', 'Kovilacheri', 'Kumbakonam', 'Karupur, Palakarai, 4ways road, Railwaystation, Mahamaham', 50, 'Active', '2:30 PM', 'Mon-Fri'),
(2, 'Afsal', 'afsal123@gmail.com', 'student', 'Route A2 Swamimalai', 'Kovilacheri', 'Swamimalai', 'Melacauvery, Kottaiyur, Puliyancheri, Burajapuram, Swamimalai', 40, 'Active', '7:00 AM', 'Mon-Fri'),
(2, 'Afsal', 'afsal123@gmail.com', 'student', 'Route A2 Swamimalai', 'Kovilacheri', 'Swamimalai', 'Melacauvery, Kottaiyur, Puliyancheri, Burajapuram, Swamimalai', 40, 'Active', '8:00 AM', 'Mon-Fri'),
(2, 'Afsal', 'afsal123@gmail.com', 'student', 'Route A2 Swamimalai', 'Kovilacheri', 'Swamimalai', 'Melacauvery, Kottaiyur, Puliyancheri, Burajapuram, Swamimalai', 40, 'Active', '9:00 AM', 'Daily'),
(2, 'Afsal', 'afsal123@gmail.com', 'student', 'Route A2 Swamimalai', 'Kovilacheri', 'Swamimalai', 'Melacauvery, Kottaiyur, Puliyancheri, Burajapuram, Swamimalai', 40, 'Active', '1:45 PM', 'Daily'),
(2, 'Afsal', 'afsal123@gmail.com', 'student', 'Route A2 Swamimalai', 'Kovilacheri', 'Swamimalai', 'Melacauvery, Kottaiyur, Puliyancheri, Burajapuram, Swamimalai', 40, 'Active', '2:30 PM', 'Mon-Fri'),
(3, 'sandy', 'sandy123@gmail.com', 'student', 'Route B1 Yaravancheri', 'Kovilacheri', 'Yaravancheri', 'Settimandabam, sakkottai, NatchiyarKovil , Mathur, Yaravancheri', 35, 'Active', '7:00 AM', 'Mon-Fri'),
(3, 'sandy', 'sandy123@gmail.com', 'student', 'Route B1 Yaravancheri', 'Kovilacheri', 'Yaravancheri', 'Settimandabam, sakkottai, NatchiyarKovil , Mathur, Yaravancheri', 35, 'Active', '9:00 AM', 'Daily'),
(3, 'sandy', 'sandy123@gmail.com', 'student', 'Route B1 Yaravancheri', 'Kovilacheri', 'Yaravancheri', 'Settimandabam, sakkottai, NatchiyarKovil , Mathur, Yaravancheri', 35, 'Active', '1:45 PM', 'Daily'),
(3, 'sandy', 'sandy123@gmail.com', 'student', 'Route B1 Yaravancheri', 'Kovilacheri', 'Yaravancheri', 'Settimandabam, sakkottai, NatchiyarKovil , Mathur, Yaravancheri', 35, 'Active', '2:30PM', 'Mon-Fri');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `busschedules`
--
ALTER TABLE `busschedules`
  ADD PRIMARY KEY (`Id`);

--
-- Indexes for table `managebus`
--
ALTER TABLE `managebus`
  ADD PRIMARY KEY (`Id`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `busschedules`
--
ALTER TABLE `busschedules`
  MODIFY `Id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=26;

--
-- AUTO_INCREMENT for table `managebus`
--
ALTER TABLE `managebus`
  MODIFY `Id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=9;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
