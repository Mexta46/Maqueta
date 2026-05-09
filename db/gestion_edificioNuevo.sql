-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Servidor: localhost
-- Tiempo de generación: 09-05-2026 a las 03:38:39
-- Versión del servidor: 10.4.32-MariaDB
-- Versión de PHP: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de datos: `gestion_edificioNuevo`
--

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `Administrador`
--

CREATE TABLE `Administrador` (
  `IdAdministrador` int(11) NOT NULL,
  `User` varchar(100) NOT NULL,
  `Contrasena` varchar(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `Area`
--

CREATE TABLE `Area` (
  `IdArea` int(11) NOT NULL,
  `Nombre` varchar(255) NOT NULL,
  `IdPiso` int(11) NOT NULL,
  `IdDocente` int(11) NOT NULL,
  `Imagen` varchar(255) NOT NULL,
  `Cuadrantes` varchar(255) NOT NULL,
  `NoArea` varchar(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `Docentes`
--

CREATE TABLE `Docentes` (
  `IdDocentes` int(11) NOT NULL,
  `Nombres` varchar(255) NOT NULL,
  `ApellidoPaterno` varchar(255) NOT NULL,
  `ApellidoMaterno` varchar(255) NOT NULL,
  `Correo` varchar(255) NOT NULL,
  `NumeroTelefonico` varchar(10) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `Edificio`
--

CREATE TABLE `Edificio` (
  `IdEdificio` int(11) NOT NULL,
  `TipoEdificio` int(11) NOT NULL,
  `Nombre` varchar(100) NOT NULL,
  `ImgMaqueta` varchar(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `Esp32`
--

CREATE TABLE `Esp32` (
  `IdEsp` int(11) NOT NULL,
  `NumeracionMicro` int(11) NOT NULL,
  `DireccionIp` varchar(255) NOT NULL,
  `DireccionMac` varchar(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `Horario`
--

CREATE TABLE `Horario` (
  `IdHorario` int(11) NOT NULL,
  `Dia` enum('Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo') NOT NULL,
  `HoraInicio` time NOT NULL,
  `HoraFin` time NOT NULL,
  `IdDocente` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `Piso`
--

CREATE TABLE `Piso` (
  `IdPiso` int(11) NOT NULL,
  `IdEdificio` int(11) NOT NULL,
  `IdEsp` int(11) NOT NULL,
  `TipoPiso` int(11) NOT NULL,
  `Imagen` varchar(255) NOT NULL,
  `Configuracion` varchar(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

--
-- Índices para tablas volcadas
--

--
-- Indices de la tabla `Administrador`
--
ALTER TABLE `Administrador`
  ADD PRIMARY KEY (`IdAdministrador`);

--
-- Indices de la tabla `Area`
--
ALTER TABLE `Area`
  ADD PRIMARY KEY (`IdArea`);

--
-- Indices de la tabla `Docentes`
--
ALTER TABLE `Docentes`
  ADD PRIMARY KEY (`IdDocentes`);

--
-- Indices de la tabla `Edificio`
--
ALTER TABLE `Edificio`
  ADD PRIMARY KEY (`IdEdificio`);

--
-- Indices de la tabla `Esp32`
--
ALTER TABLE `Esp32`
  ADD PRIMARY KEY (`IdEsp`);

--
-- Indices de la tabla `Horario`
--
ALTER TABLE `Horario`
  ADD PRIMARY KEY (`IdHorario`);

--
-- Indices de la tabla `Piso`
--
ALTER TABLE `Piso`
  ADD PRIMARY KEY (`IdPiso`);

--
-- AUTO_INCREMENT de las tablas volcadas
--

--
-- AUTO_INCREMENT de la tabla `Administrador`
--
ALTER TABLE `Administrador`
  MODIFY `IdAdministrador` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `Area`
--
ALTER TABLE `Area`
  MODIFY `IdArea` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `Docentes`
--
ALTER TABLE `Docentes`
  MODIFY `IdDocentes` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `Edificio`
--
ALTER TABLE `Edificio`
  MODIFY `IdEdificio` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `Esp32`
--
ALTER TABLE `Esp32`
  MODIFY `IdEsp` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `Horario`
--
ALTER TABLE `Horario`
  MODIFY `IdHorario` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `Piso`
--
ALTER TABLE `Piso`
  MODIFY `IdPiso` int(11) NOT NULL AUTO_INCREMENT;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
