-- Base de datos independiente para VetCare.
CREATE DATABASE IF NOT EXISTS vetcare
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE vetcare;

CREATE TABLE IF NOT EXISTS citas (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  propietario VARCHAR(60) NOT NULL,
  mascota VARCHAR(40) NOT NULL,
  especie VARCHAR(20) NOT NULL,
  correo VARCHAR(100) NOT NULL,
  telefono CHAR(10) NOT NULL,
  servicio VARCHAR(60) NOT NULL,
  fecha DATE NOT NULL,
  mensaje VARCHAR(500) NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
