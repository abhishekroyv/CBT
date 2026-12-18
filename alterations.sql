SELECT * FROM knowledgecheck2.question_coding_metadata;
ALTER TABLE student_responses ADD COLUMN is_correct BOOLEAN DEFAULT FALSE;
CREATE TABLE student_coding_responses (
    response_id INT AUTO_INCREMENT PRIMARY KEY,
    candidate_id INT NOT NULL,
    exam_id INT NOT NULL,
    question_id INT NOT NULL,
    submitted_code TEXT NULL,
    is_correct BOOLEAN DEFAULT FALSE,
    tests_passed INT DEFAULT 0,
    total_tests INT DEFAULT 0,
    time_spent_seconds INT DEFAULT 0,
    FOREIGN KEY (candidate_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (exam_id) REFERENCES exams(exam_id) ON DELETE CASCADE,
    FOREIGN KEY (question_id) REFERENCES questions(question_id) ON DELETE CASCADE
);
CREATE TABLE exam_questions (
    exam_id INT NOT NULL,
    question_id INT NOT NULL,
    PRIMARY KEY (exam_id, question_id),
    FOREIGN KEY (exam_id) REFERENCES exams(exam_id) ON DELETE CASCADE,
    FOREIGN KEY (question_id) REFERENCES questions(question_id) ON DELETE CASCADE
);
ALTER TABLE questions 
MODIFY COLUMN question_type ENUM('MCQ', 'MSQ', 'FITB', 'CODING') NOT NULL;