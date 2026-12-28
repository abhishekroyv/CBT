-- ====================================================================
-- 1. INITIALIZE TARGET DATABASE NAMESPACE ENVIRONMENT
-- ====================================================================
CREATE DATABASE IF NOT EXISTS knowledgecheck2
    DEFAULT CHARACTER SET utf8mb4 
    COLLATE utf8mb4_unicode_ci;

USE knowledgecheck2;
-- ====================================================================
-- 3. INITIALIZE THE MASTER UNIFIED USERS & ACCESS MANAGER
-- ====================================================================
CREATE TABLE IF NOT EXISTS users (
    user_id     INT AUTO_INCREMENT,
    username    VARCHAR(100) NOT NULL,
    full_name   VARCHAR(150) NOT NULL,
    email       VARCHAR(150) NOT NULL,
    password    VARCHAR(255) NOT NULL,
    role        ENUM('admin', 'editor', 'recruiter', 'candidate') NOT NULL DEFAULT 'candidate',
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id),
    UNIQUE KEY uniq_username (username),
    UNIQUE KEY uniq_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 4. BUSINESS DOMAIN CONFIGURATION DICTIONARIES (TOPICS & CORE ROLES)
-- ====================================================================
CREATE TABLE IF NOT EXISTS topics (
    topic_id    INT AUTO_INCREMENT PRIMARY KEY,
    topic_name  VARCHAR(150) NOT NULL,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_topic_name (topic_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS job_roles (
    role_id     INT AUTO_INCREMENT PRIMARY KEY,
    role_name   VARCHAR(150) NOT NULL,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_role_name (role_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 5. EXAM RULES & CORE TESTING SPECIFICATIONS DEFINITIONS
-- ====================================================================
CREATE TABLE IF NOT EXISTS exams (
    exam_id                 INT AUTO_INCREMENT PRIMARY KEY,
    title                   VARCHAR(255) NOT NULL,
    duration_minutes        INT NOT NULL DEFAULT 60,
    enable_negative_marking BOOLEAN NOT NULL DEFAULT FALSE,
    negative_score          DECIMAL(3,2) NOT NULL DEFAULT 0.00,
    created_at              TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 6. QUESTION REPOSITORIES & SELECTION MATRIX OPTIONS
-- ====================================================================
CREATE TABLE IF NOT EXISTS questions (
    question_id      INT AUTO_INCREMENT PRIMARY KEY,
    topic_name       VARCHAR(150) NOT NULL,
    question_text    TEXT NOT NULL,
    -- Extended ENUM set to accept the new 'CODING' evaluator parameter natively
    question_type    ENUM('MCQ', 'MSQ', 'FITB', 'CODING') NOT NULL DEFAULT 'MCQ',
    difficulty_level ENUM('Easy', 'Medium', 'Hard') NOT NULL DEFAULT 'Easy',
    points           DECIMAL(4,2) NOT NULL DEFAULT 1.00,
    explanation      TEXT NULL DEFAULT NULL,
    created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_q_topic_map FOREIGN KEY (topic_name) 
        REFERENCES topics (topic_name) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS question_options (
    option_id    INT AUTO_INCREMENT PRIMARY KEY,
    question_id  INT NOT NULL,
    option_text  TEXT NOT NULL,
    is_correct   BOOLEAN NOT NULL DEFAULT FALSE,
    option_score DECIMAL(4,2) NOT NULL DEFAULT 0.00, 
    CONSTRAINT fk_opt_question FOREIGN KEY (question_id) 
        REFERENCES questions (question_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 7. NEW MODULE SUB-SCHEMAS: CODING QUESTION EVALUATOR COMPONENT METADATA
-- ====================================================================
CREATE TABLE IF NOT EXISTS question_coding_metadata (
    coding_meta_id   INT AUTO_INCREMENT PRIMARY KEY,
    question_id      INT NOT NULL,
    problem_title    VARCHAR(255) NOT NULL,
    programming_lang VARCHAR(50) NOT NULL DEFAULT 'python',
    starter_code     TEXT NOT NULL,
    expected_func    VARCHAR(150) NOT NULL, 
    time_limit_sec   INT NOT NULL DEFAULT 5,
    CONSTRAINT fk_coding_meta_q FOREIGN KEY (question_id) 
        REFERENCES questions (question_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS coding_test_cases (
    test_case_id    INT AUTO_INCREMENT PRIMARY KEY,
    question_id     INT NOT NULL,
    input_data      TEXT NOT NULL, 
    expected_output TEXT NOT NULL, 
    is_hidden       BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT fk_coding_test_q FOREIGN KEY (question_id) 
        REFERENCES questions (question_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 8. RANDOMIZED BLUEPRINT WEIGHT SCHEMAS (PRESETS & AD-HOC MATRIX)
-- ====================================================================
CREATE TABLE IF NOT EXISTS job_role_blueprint_items (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    role_id      INT NOT NULL,
    topic_id     INT NOT NULL,
    easy_count   INT NOT NULL DEFAULT 0,
    medium_count INT NOT NULL DEFAULT 0,
    hard_count   INT NOT NULL DEFAULT 0,
    UNIQUE KEY uniq_role_topic (role_id, topic_id),
    CONSTRAINT fk_jrb_role FOREIGN KEY (role_id) REFERENCES job_roles (role_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_jrb_topic FOREIGN KEY (topic_id) REFERENCES topics (topic_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exam_questions_blueprint (
    blueprint_id INT AUTO_INCREMENT PRIMARY KEY,
    exam_id      INT NOT NULL,
    topic_id     INT NOT NULL,
    easy_count   INT NOT NULL DEFAULT 0,
    medium_count INT NOT NULL DEFAULT 0,
    hard_count   INT NOT NULL DEFAULT 0,
    UNIQUE KEY uniq_exam_topic_bp (exam_id, topic_id),
    CONSTRAINT fk_eqb_exam FOREIGN KEY (exam_id) REFERENCES exams (exam_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_eqb_topic FOREIGN KEY (topic_id) REFERENCES topics (topic_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 9. RESTRICTED TARGET AUDIENCE EXAM ASSIGNMENTS MAPPER
-- ====================================================================
CREATE TABLE IF NOT EXISTS exam_assignments (
    assignment_id INT AUTO_INCREMENT PRIMARY KEY,
    exam_id       INT NOT NULL,
    user_id       INT NOT NULL, 
    assigned_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_exam_user_assignment (exam_id, user_id),
    CONSTRAINT fk_asgn_exam FOREIGN KEY (exam_id) REFERENCES exams (exam_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_asgn_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 10. CALENDAR ACTIVE TIMEFRAME SCHEDULE SLOTS
-- ====================================================================
CREATE TABLE IF NOT EXISTS exam_schedules (
    schedule_id  INT AUTO_INCREMENT PRIMARY KEY,
    exam_id      INT NOT NULL,
    start_window DATETIME NOT NULL,
    end_window   DATETIME NOT NULL,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sch_exam FOREIGN KEY (exam_id) REFERENCES exams (exam_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 11. STUDENT PROGRESS TRACKING, LOGS & CACHING PIPELINES
-- ====================================================================
CREATE TABLE IF NOT EXISTS invitations (
    invitation_id       INT AUTO_INCREMENT PRIMARY KEY,
    email               VARCHAR(150) NOT NULL,
    target_role         ENUM('admin', 'editor', 'recruiter') NOT NULL DEFAULT 'editor',
    token               VARCHAR(255) NOT NULL,
    is_used             BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at          DATETIME NOT NULL,
    created_by_admin_id INT NULL, 
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_token (token),
    CONSTRAINT fk_invites_creator FOREIGN KEY (created_by_admin_id) 
        REFERENCES users (user_id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exam_attempts (
    attempt_id             INT AUTO_INCREMENT PRIMARY KEY,
    exam_id                INT NOT NULL,
    candidate_id           INT NOT NULL,
    total_score            DECIMAL(6,2) NOT NULL DEFAULT 0.00,
    status                 VARCHAR(50) NOT NULL DEFAULT 'ongoing',
    start_time             DATETIME NOT NULL,
    end_time               DATETIME NULL DEFAULT NULL,
    duration_taken_seconds INT NULL DEFAULT 0,
    CONSTRAINT fk_att_exam FOREIGN KEY (exam_id) 
        REFERENCES exams (exam_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_att_candidate FOREIGN KEY (candidate_id)         
        REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exam_attempt_questions (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    attempt_id     INT NOT NULL,
    question_id    INT NOT NULL,
    question_order INT NOT NULL DEFAULT 0,
    UNIQUE KEY uniq_attempt_question (attempt_id, question_id),
    CONSTRAINT fk_sqo_attempt FOREIGN KEY (attempt_id) 
        REFERENCES exam_attempts (attempt_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_sqo_question FOREIGN KEY (question_id) 
        REFERENCES questions (question_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_responses (
    response_id         INT AUTO_INCREMENT PRIMARY KEY,
    candidate_id        INT NOT NULL,
    exam_id             INT NOT NULL,
    question_id         INT NOT NULL,
    selected_option_ids VARCHAR(255) NULL DEFAULT NULL,
    text_answer         TEXT NULL DEFAULT NULL,
    submitted_type      ENUM('INT', 'FLOAT', 'STR') NOT NULL DEFAULT 'STR',
    time_spent_seconds  INT DEFAULT 0,
    CONSTRAINT fk_res_candidate FOREIGN KEY (candidate_id) 
        REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_res_exam FOREIGN KEY (exam_id) 
        REFERENCES exams (exam_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_res_question FOREIGN KEY (question_id) 
        REFERENCES questions (question_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 12. RUNTIME TELEMETRY TRACKING: CANDIDATE CODING SUBMISSIONS
-- ====================================================================
CREATE TABLE IF NOT EXISTS student_coding_submissions (
    submission_id      INT AUTO_INCREMENT PRIMARY KEY,
    candidate_id       INT NOT NULL,
    exam_id            INT NOT NULL,
    question_id        INT NOT NULL,
    submitted_code     TEXT NOT NULL,
    execution_status   VARCHAR(100) NOT NULL, 
    tests_passed       INT NOT NULL DEFAULT 0,
    total_tests        INT NOT NULL DEFAULT 0,
    score_obtained     DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    execution_time_sec DECIMAL(4,3) NOT NULL DEFAULT 0.000,
    submitted_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_scs_candidate FOREIGN KEY (candidate_id) REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_scs_exam FOREIGN KEY (exam_id) REFERENCES exams (exam_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_scs_question FOREIGN KEY (question_id) REFERENCES questions (question_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 12b. EXAM-QUESTION JUNCTION TABLE (PRE-ALLOCATED QUESTION SETS)
-- ====================================================================
CREATE TABLE IF NOT EXISTS exam_questions (
    exam_id      INT NOT NULL,
    question_id  INT NOT NULL,
    PRIMARY KEY (exam_id, question_id),
    CONSTRAINT fk_eq_exam FOREIGN KEY (exam_id) REFERENCES exams (exam_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_eq_question FOREIGN KEY (question_id) REFERENCES questions (question_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 13. SYSTEM PERFORMANCE INDICES (SPEED TRANSACTIONS TUNING)
-- ====================================================================
CREATE INDEX idx_asgn_lookup_combo ON exam_assignments (user_id, exam_id);
CREATE INDEX idx_res_exam_candidate ON student_responses (exam_id, candidate_id);
CREATE INDEX idx_eaq_attempt_order ON exam_attempt_questions (attempt_id, question_order);
CREATE INDEX idx_scs_lookup ON student_coding_submissions (candidate_id, exam_id, question_id);