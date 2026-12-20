-- Hostel Attendance Management System - MySQL 8 Schema
-- Single-role (WARDEN) normalized relational database

CREATE DATABASE IF NOT EXISTS hostel_attendance
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE hostel_attendance;

-- 1. Wardens (Single authenticated user role)
CREATE TABLE IF NOT EXISTS wardens (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(191) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  token_version INT UNSIGNED NOT NULL DEFAULT 1,
  reset_token_hash VARCHAR(255) NULL,
  reset_token_expires_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_wardens_email (email)
) ENGINE=InnoDB;

-- 2. Academic Years
CREATE TABLE IF NOT EXISTS academic_years (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status ENUM('ACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'ARCHIVED',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_academic_years_name (name),
  INDEX idx_academic_years_status (status),
  CONSTRAINT chk_academic_year_dates CHECK (end_date > start_date)
) ENGINE=InnoDB;

-- 3. Rooms
CREATE TABLE IF NOT EXISTS rooms (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room_number VARCHAR(30) NOT NULL,
  block VARCHAR(50) NOT NULL,
  floor VARCHAR(30) NOT NULL,
  room_type ENUM('SINGLE', 'DOUBLE', 'TRIPLE', 'DORMITORY', 'OTHER') NOT NULL DEFAULT 'DOUBLE',
  total_capacity INT UNSIGNED NOT NULL,
  current_occupancy INT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('AVAILABLE', 'FULL', 'MAINTENANCE') NOT NULL DEFAULT 'AVAILABLE',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_rooms_block_number (block, room_number),
  INDEX idx_rooms_status (status),
  INDEX idx_rooms_block_floor (block, floor),
  CONSTRAINT chk_rooms_capacity CHECK (total_capacity >= 1),
  CONSTRAINT chk_rooms_occupancy CHECK (current_occupancy <= total_capacity)
) ENGINE=InnoDB;

-- 4. Students
CREATE TABLE IF NOT EXISTS students (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  register_number VARCHAR(50) NOT NULL,
  name VARCHAR(150) NOT NULL,
  gender ENUM('MALE', 'FEMALE', 'OTHER') NOT NULL DEFAULT 'MALE',
  date_of_birth DATE NOT NULL,
  phone VARCHAR(20) NOT NULL,
  parent_name VARCHAR(150) NOT NULL,
  parent_contact VARCHAR(20) NOT NULL,
  department VARCHAR(100) NOT NULL,
  course VARCHAR(100) NOT NULL,
  year_of_study TINYINT UNSIGNED NOT NULL,
  academic_year_id INT UNSIGNED NOT NULL,
  current_room_id INT UNSIGNED NULL,
  admission_date DATE NOT NULL,
  status ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_students_register_number (register_number),
  INDEX idx_students_name (name),
  INDEX idx_students_status (status),
  INDEX idx_students_academic_year (academic_year_id),
  INDEX idx_students_current_room (current_room_id),
  CONSTRAINT fk_students_academic_year
    FOREIGN KEY (academic_year_id) REFERENCES academic_years(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_students_current_room
    FOREIGN KEY (current_room_id) REFERENCES rooms(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 5. Student Room Allocations (Historical & active room assignments)
CREATE TABLE IF NOT EXISTS student_room_allocations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id INT UNSIGNED NOT NULL,
  room_id INT UNSIGNED NOT NULL,
  academic_year_id INT UNSIGNED NOT NULL,
  assigned_by INT UNSIGNED NOT NULL,
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  unassigned_at DATETIME NULL,
  allocation_type ENUM('ASSIGNED', 'TRANSFERRED_IN', 'UNASSIGNED') NOT NULL DEFAULT 'ASSIGNED',
  remarks VARCHAR(255) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_alloc_student_active (student_id, is_active),
  INDEX idx_alloc_room_active (room_id, is_active),
  INDEX idx_alloc_academic_year (academic_year_id),
  CONSTRAINT fk_alloc_student
    FOREIGN KEY (student_id) REFERENCES students(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_alloc_room
    FOREIGN KEY (room_id) REFERENCES rooms(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_alloc_academic_year
    FOREIGN KEY (academic_year_id) REFERENCES academic_years(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_alloc_warden
    FOREIGN KEY (assigned_by) REFERENCES wardens(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 6. Daily Attendance
CREATE TABLE IF NOT EXISTS attendance (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id INT UNSIGNED NOT NULL,
  room_id INT UNSIGNED NULL,
  academic_year_id INT UNSIGNED NOT NULL,
  attendance_date DATE NOT NULL,
  status ENUM('PRESENT', 'ABSENT') NOT NULL,
  marked_by INT UNSIGNED NOT NULL,
  remarks VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_attendance_student_date (student_id, attendance_date),
  INDEX idx_attendance_date (attendance_date),
  INDEX idx_attendance_year_date (academic_year_id, attendance_date),
  INDEX idx_attendance_room_date (room_id, attendance_date),
  INDEX idx_attendance_status (status),
  CONSTRAINT fk_attendance_student
    FOREIGN KEY (student_id) REFERENCES students(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_attendance_room
    FOREIGN KEY (room_id) REFERENCES rooms(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_attendance_academic_year
    FOREIGN KEY (academic_year_id) REFERENCES academic_years(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_attendance_warden
    FOREIGN KEY (marked_by) REFERENCES wardens(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 7. Attendance Audit Logs (Tracks every edit to attendance records)
CREATE TABLE IF NOT EXISTS attendance_audit_logs (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  attendance_id INT UNSIGNED NOT NULL,
  student_id INT UNSIGNED NOT NULL,
  previous_status ENUM('PRESENT', 'ABSENT') NOT NULL,
  new_status ENUM('PRESENT', 'ABSENT') NOT NULL,
  previous_remarks VARCHAR(255) NULL,
  new_remarks VARCHAR(255) NULL,
  edit_reason VARCHAR(255) NOT NULL,
  edited_by INT UNSIGNED NOT NULL,
  edited_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_attendance (attendance_id),
  INDEX idx_audit_student (student_id),
  INDEX idx_audit_edited_at (edited_at),
  CONSTRAINT fk_audit_attendance
    FOREIGN KEY (attendance_id) REFERENCES attendance(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_audit_student
    FOREIGN KEY (student_id) REFERENCES students(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_audit_warden
    FOREIGN KEY (edited_by) REFERENCES wardens(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;
