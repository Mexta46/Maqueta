-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Servidor: localhost
-- Tiempo de generación: 11-05-2026 a las 08:09:35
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
-- Base de datos: `gestion_edificio`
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

--
-- Volcado de datos para la tabla `Administrador`
--

INSERT INTO `Administrador` (`IdAdministrador`, `User`, `Contrasena`) VALUES
(1, 'admin', '123'),
(2, 'Nuevo', 'Nuego2');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `Area`
--

CREATE TABLE `Area` (
  `IdArea` int(11) NOT NULL,
  `Nombre` varchar(255) NOT NULL,
  `IdPiso` int(11) NOT NULL,
  `IdPersonal` int(11) DEFAULT NULL,
  `Imagen` varchar(255) NOT NULL,
  `Cuadrantes` varchar(255) NOT NULL,
  `NoArea` varchar(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

--
-- Volcado de datos para la tabla `Area`
--

INSERT INTO `Area` (`IdArea`, `Nombre`, `IdPiso`, `IdPersonal`, `Imagen`, `Cuadrantes`, `NoArea`) VALUES
(49, 'Área 10', 6, NULL, '', '10', '1'),
(50, 'Área 11', 6, NULL, '', '11', '2'),
(51, 'Área 12', 6, NULL, '', '12', '3'),
(52, 'Área 12', 6, NULL, '', '9,13', '4'),
(53, 'Área 13', 6, NULL, '', '14,15', '5');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `Edificio`
--

CREATE TABLE `Edificio` (
  `IdEdificio` int(11) NOT NULL,
  `TipoEdificio` int(11) NOT NULL,
  `Nombre` varchar(100) NOT NULL,
  `ImgMaqueta` varchar(255) DEFAULT NULL,
  `Seleccionado` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

--
-- Volcado de datos para la tabla `Edificio`
--

INSERT INTO `Edificio` (`IdEdificio`, `TipoEdificio`, `Nombre`, `ImgMaqueta`, `Seleccionado`) VALUES
(6, 2, 'Nuevo 2', '', 0),
(9, 2, 'Nuevo', '', 1),
(10, 2, 'Nuevo 3', '', 0);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `Esp32`
--

CREATE TABLE `Esp32` (
  `IdEsp` int(11) NOT NULL,
  `DireccionIp` varchar(255) NOT NULL,
  `DireccionMac` varchar(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

--
-- Volcado de datos para la tabla `Esp32`
--

INSERT INTO `Esp32` (`IdEsp`, `DireccionIp`, `DireccionMac`) VALUES
(3, '000.000.000.000', 'B0:CB:D8:8A:6D:9C'),
(4, '192.168.1.11', '28:05:A5:31:B1:4C');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `Horario`
--

CREATE TABLE `Horario` (
  `IdHorario` int(11) NOT NULL,
  `Dia` enum('Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo') NOT NULL,
  `HoraInicio` time NOT NULL,
  `HoraFin` time NOT NULL,
  `IdPersonal` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

--
-- Volcado de datos para la tabla `Horario`
--

INSERT INTO `Horario` (`IdHorario`, `Dia`, `HoraInicio`, `HoraFin`, `IdPersonal`) VALUES
(4, 'Miércoles', '09:00:00', '16:00:00', 1),
(5, 'Martes', '09:00:00', '16:00:00', 1),
(6, 'Lunes', '09:00:00', '16:00:00', 1);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `Personal`
--

CREATE TABLE `Personal` (
  `IdPersonal` int(11) NOT NULL,
  `Nombres` varchar(255) NOT NULL,
  `ApellidoPaterno` varchar(255) NOT NULL,
  `ApellidoMaterno` varchar(255) NOT NULL,
  `Correo` varchar(255) NOT NULL,
  `NumeroTelefonico` varchar(10) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

--
-- Volcado de datos para la tabla `Personal`
--

INSERT INTO `Personal` (`IdPersonal`, `Nombres`, `ApellidoPaterno`, `ApellidoMaterno`, `Correo`, `NumeroTelefonico`) VALUES
(1, 'Roman', 'Ortega', 'Hernandez', 'division_sistemas@itesa.edu.mx', '7751123457');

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
-- Volcado de datos para la tabla `Piso`
--

INSERT INTO `Piso` (`IdPiso`, `IdEdificio`, `IdEsp`, `TipoPiso`, `Imagen`, `Configuracion`) VALUES
(5, 6, 3, 1, '', '0,0,0,0,0,0,0,0,0,0%000000000'),
(6, 6, 4, 2, '', '0,0,0,1,0,1,0,0,0,0%FF3B30,34C759,007AFF,FF9500,FF3B30,00C7BE,00C7BE'),
(11, 9, 3, 1, '', '0,0,0,0,0,0,0,0,0,0%000000000'),
(12, 9, 4, 2, '', '0,0,0,0,0,0,0,0,0,0%FF3B30,34C759,007AFF,FF9500,AF52DE,00C7BE,FFCC00'),
(13, 10, 3, 1, '', '0,0,0,0,0,0,0,0,0,0%000000000'),
(14, 10, 4, 2, '', '0,0,0,0,0,0,0,0,0,0%FF3B30,34C759,007AFF,FF9500,AF52DE,00C7BE,FFCC00');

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
  ADD PRIMARY KEY (`IdArea`),
  ADD KEY `fk_area_piso` (`IdPiso`),
  ADD KEY `fk_area_personal` (`IdPersonal`);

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
  ADD PRIMARY KEY (`IdHorario`),
  ADD KEY `fk_horario_personal` (`IdPersonal`);

--
-- Indices de la tabla `Personal`
--
ALTER TABLE `Personal`
  ADD PRIMARY KEY (`IdPersonal`);

--
-- Indices de la tabla `Piso`
--
ALTER TABLE `Piso`
  ADD PRIMARY KEY (`IdPiso`),
  ADD KEY `fk_piso_edificio` (`IdEdificio`),
  ADD KEY `fk_piso_esp` (`IdEsp`);

--
-- AUTO_INCREMENT de las tablas volcadas
--

--
-- AUTO_INCREMENT de la tabla `Administrador`
--
ALTER TABLE `Administrador`
  MODIFY `IdAdministrador` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT de la tabla `Area`
--
ALTER TABLE `Area`
  MODIFY `IdArea` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=54;

--
-- AUTO_INCREMENT de la tabla `Edificio`
--
ALTER TABLE `Edificio`
  MODIFY `IdEdificio` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=11;

--
-- AUTO_INCREMENT de la tabla `Horario`
--
ALTER TABLE `Horario`
  MODIFY `IdHorario` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT de la tabla `Personal`
--
ALTER TABLE `Personal`
  MODIFY `IdPersonal` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT de la tabla `Piso`
--
ALTER TABLE `Piso`
  MODIFY `IdPiso` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=15;

--
-- Restricciones para tablas volcadas
--

--
-- Filtros para la tabla `Area`
--
ALTER TABLE `Area`
  ADD CONSTRAINT `fk_area_personal` FOREIGN KEY (`IdPersonal`) REFERENCES `Personal` (`IdPersonal`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_area_piso` FOREIGN KEY (`IdPiso`) REFERENCES `Piso` (`IdPiso`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `Horario`
--
ALTER TABLE `Horario`
  ADD CONSTRAINT `fk_horario_personal` FOREIGN KEY (`IdPersonal`) REFERENCES `Personal` (`IdPersonal`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `Piso`
--
ALTER TABLE `Piso`
  ADD CONSTRAINT `fk_piso_edificio` FOREIGN KEY (`IdEdificio`) REFERENCES `Edificio` (`IdEdificio`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_piso_esp` FOREIGN KEY (`IdEsp`) REFERENCES `Esp32` (`IdEsp`) ON DELETE CASCADE ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
