from datetime import datetime
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

# ========================================================
# 1. CORE UNIFIED IDENTITY & ACCOUNT MANAGER
# ========================================================

class User(db.Model):
    __tablename__ = 'users'
    
    user_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    username = db.Column(db.String(100), unique=True, nullable=False)
    full_name = db.Column(db.String(150), nullable=False)
    email = db.Column(db.String(150), unique=True, nullable=False)
    password = db.Column(db.String(255), nullable=False)
    role = db.Column(db.Enum('admin', 'editor', 'recruiter', 'candidate'), nullable=False, default='candidate')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    # Relationship pipelines
    created_invitations = db.relationship('Invitation', backref='admin_creator', lazy=True)
    assignments = db.relationship('ExamAssignment', backref='candidate_user', cascade="all, delete-orphan", lazy=True)
    attempts = db.relationship('ExamAttempt', backref='candidate_user', cascade="all, delete-orphan", lazy=True)
    responses = db.relationship('StudentResponse', backref='candidate_user', cascade="all, delete-orphan", lazy=True)


# ========================================================
# 2. STRUCTURAL KNOWLEDGE DOMAINS & DIRECTORIES
# ========================================================

class Topic(db.Model):
    __tablename__ = 'topics'
    
    topic_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    topic_name = db.Column(db.String(150), unique=True, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    # Downstream question maps and blueprints
    questions = db.relationship('Question', backref='topic_ref', lazy=True)
    role_blueprints = db.relationship('JobRoleBlueprintItem', backref='topic_ref', cascade="all, delete-orphan", lazy=True)
    exam_blueprints = db.relationship('ExamQuestionsBlueprint', backref='topic_ref', cascade="all, delete-orphan", lazy=True)


class JobRole(db.Model):
    __tablename__ = 'job_roles'
    
    role_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    role_name = db.Column(db.String(150), unique=True, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    blueprint_items = db.relationship('JobRoleBlueprintItem', backref='job_role_ref', cascade="all, delete-orphan", lazy=True)


# ========================================================
# 3. EXAMS & SCHEDULING SPECIFICATIONS SCHEMAS
# ========================================================

class Exam(db.Model):
    __tablename__ = 'exams'
    
    exam_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    title = db.Column(db.String(255), nullable=False)
    duration_minutes = db.Column(db.Integer, nullable=False, default=60)
    enable_negative_marking = db.Column(db.Boolean, default=False, nullable=False)
    negative_score = db.Column(db.Numeric(3, 2), default=0.00, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    # Mapped downstream dependencies
    blueprints = db.relationship('ExamQuestionsBlueprint', backref='exam_ref', cascade="all, delete-orphan", lazy=True)
    assignments = db.relationship('ExamAssignment', backref='exam_ref', cascade="all, delete-orphan", lazy=True)
    schedules = db.relationship('ExamSchedule', backref='exam_ref', cascade="all, delete-orphan", lazy=True)
    attempts = db.relationship('ExamAttempt', backref='exam_ref', cascade="all, delete-orphan", lazy=True)
    responses = db.relationship('StudentResponse', backref='exam_ref', cascade="all, delete-orphan", lazy=True)


class ExamSchedule(db.Model):
    __tablename__ = 'exam_schedules'
    
    schedule_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    exam_id = db.Column(db.Integer, db.ForeignKey('exams.exam_id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    start_window = db.Column(db.DateTime, nullable=False)
    end_window = db.Column(db.DateTime, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


# ========================================================
# 4. EXAM AUDIENCE ASSIGNMENT JUNCTION MATRIX
# ========================================================

class ExamAssignment(db.Model):
    __tablename__ = 'exam_assignments'
    
    assignment_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    exam_id = db.Column(db.Integer, db.ForeignKey('exams.exam_id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('users.user_id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    assigned_at = db.Column(db.DateTime, default=datetime.utcnow)

    __table_args__ = (db.UniqueConstraint('exam_id', 'user_id', name='uniq_exam_user_assignment'),)


# ========================================================
# 5. RANDOMIZED BLUEPRINT ENGINE STRATEGIES
# ========================================================

class JobRoleBlueprintItem(db.Model):
    __tablename__ = 'job_role_blueprint_items'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    role_id = db.Column(db.Integer, db.ForeignKey('job_roles.role_id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    topic_id = db.Column(db.Integer, db.ForeignKey('topics.topic_id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    easy_count = db.Column(db.Integer, nullable=False, default=0)
    medium_count = db.Column(db.Integer, nullable=False, default=0)
    hard_count = db.Column(db.Integer, nullable=False, default=0)

    __table_args__ = (db.UniqueConstraint('role_id', 'topic_id', name='uniq_role_topic'),)


class ExamQuestionsBlueprint(db.Model):
    __tablename__ = 'exam_questions_blueprint'
    
    blueprint_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    exam_id = db.Column(db.Integer, db.ForeignKey('exams.exam_id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    topic_id = db.Column(db.Integer, db.ForeignKey('topics.topic_id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    easy_count = db.Column(db.Integer, nullable=False, default=0)
    medium_count = db.Column(db.Integer, nullable=False, default=0)
    hard_count = db.Column(db.Integer, nullable=False, default=0)

    __table_args__ = (db.UniqueConstraint('exam_id', 'topic_id', name='uniq_exam_topic_bp'),)


class ExamQuestions(db.Model):
    """Junction table linking exams to their pre-allocated question sets."""
    __tablename__ = 'exam_questions'
    
    exam_id = db.Column(db.Integer, db.ForeignKey('exams.exam_id', ondelete='CASCADE', onupdate='CASCADE'), primary_key=True, nullable=False)
    question_id = db.Column(db.Integer, db.ForeignKey('questions.question_id', ondelete='CASCADE', onupdate='CASCADE'), primary_key=True, nullable=False)

    # Relationships for easy navigation
    exam = db.relationship('Exam', backref=db.backref('exam_questions', cascade='all, delete-orphan', lazy=True))
    question = db.relationship('Question', backref=db.backref('exam_links', cascade='all, delete-orphan', lazy=True))


# ========================================================
# 6. QUESTION REPOSITORIES & OPTION CORRELATIONS
# ========================================================

class Question(db.Model):
    __tablename__ = 'questions'
    
    question_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    topic_name = db.Column(db.String(150), db.ForeignKey('topics.topic_name', ondelete='RESTRICT', onupdate='CASCADE'), nullable=False)
    question_text = db.Column(db.Text, nullable=False)
    question_type = db.Column(db.Enum('MCQ', 'MSQ', 'FITB', 'CODING'), nullable=False, default='MCQ')
    difficulty_level = db.Column(db.Enum('Easy', 'Medium', 'Hard'), nullable=False, default='Easy')
    points = db.Column(db.Numeric(4, 2), nullable=False, default=1.00)
    explanation = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    # Dependent options, sequencing and candidate inputs maps
    options = db.relationship('QuestionOption', backref='question_ref', cascade="all, delete-orphan", lazy=True)
    ordered_in_attempts = db.relationship('ExamAttemptQuestions', backref='question_ref', cascade="all, delete-orphan", lazy=True)
    student_responses = db.relationship('StudentResponse', backref='question_ref', cascade="all, delete-orphan", lazy=True)


class QuestionOption(db.Model):
    __tablename__ = 'question_options'
    
    option_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    question_id = db.Column(db.Integer, db.ForeignKey('questions.question_id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    option_text = db.Column(db.Text, nullable=False)
    is_correct = db.Column(db.Boolean, nullable=False, default=False)
    option_score = db.Column(db.Numeric(4, 2), nullable=False, default=0.00)


# ========================================================
# 7. INVITES, REAL-TIME ATTEMPTS & GRADING PIPE LAYER
# ========================================================

class Invitation(db.Model):
    __tablename__ = 'invitations'
    
    invitation_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    email = db.Column(db.String(150), nullable=False)
    target_role = db.Column(db.Enum('admin', 'editor', 'recruiter'), nullable=False, default='editor')
    token = db.Column(db.String(255), unique=True, nullable=False)
    is_used = db.Column(db.Boolean, nullable=False, default=False)
    expires_at = db.Column(db.DateTime, nullable=False)
    created_by_admin_id = db.Column(db.Integer, db.ForeignKey('users.user_id', ondelete='SET NULL', onupdate='CASCADE'), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class ExamAttempt(db.Model):
    __tablename__ = 'exam_attempts'
    
    attempt_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    exam_id = db.Column(db.Integer, db.ForeignKey('exams.exam_id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    candidate_id = db.Column(db.Integer, db.ForeignKey('users.user_id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    total_score = db.Column(db.Numeric(6, 2), nullable=False, default=0.00)
    status = db.Column(db.String(50), nullable=False, default='ongoing')
    start_time = db.Column(db.DateTime, nullable=False)
    end_time = db.Column(db.DateTime, nullable=True, default=None)
    duration_taken_seconds = db.Column(db.Integer, nullable=True, default=0)

    attempt_questions = db.relationship('ExamAttemptQuestions', backref='attempt_ref', cascade="all, delete-orphan", lazy=True)


class ExamAttemptQuestions(db.Model):
    __tablename__ = 'exam_attempt_questions'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    attempt_id = db.Column(db.Integer, db.ForeignKey('exam_attempts.attempt_id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    question_id = db.Column(db.Integer, db.ForeignKey('questions.question_id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    question_order = db.Column(db.Integer, nullable=False, default=0)

    __table_args__ = (db.UniqueConstraint('attempt_id', 'question_id', name='uniq_attempt_question'),)


class StudentResponse(db.Model):
    __tablename__ = 'student_responses'

    response_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    candidate_id = db.Column(db.Integer, db.ForeignKey('users.user_id', ondelete='CASCADE'), nullable=False)
    exam_id = db.Column(db.Integer, db.ForeignKey('exams.exam_id', ondelete='CASCADE'), nullable=False)
    question_id = db.Column(db.Integer, db.ForeignKey('questions.question_id', ondelete='CASCADE'), nullable=False)
    selected_option_ids = db.Column(db.String(255), nullable=True, default=None)
    text_answer = db.Column(db.Text, nullable=True, default=None)
    submitted_type = db.Column(db.Enum('INT', 'FLOAT', 'STR'), nullable=False, default='STR')
    time_spent_seconds = db.Column(db.Integer, default=0)
    
    # 🚀 OPTION 2 INTEGRATION: Tracks clean pass/fail statuses evaluated by the coding sandbox
    is_correct = db.Column(db.Boolean, default=False, nullable=False)

# Add this new model class inside your models.py file
class StudentCodingResponse(db.Model):
    __tablename__ = 'student_coding_responses'

    response_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    candidate_id = db.Column(db.Integer, db.ForeignKey('users.user_id', ondelete='CASCADE'), nullable=False)
    exam_id = db.Column(db.Integer, db.ForeignKey('exams.exam_id', ondelete='CASCADE'), nullable=False)
    question_id = db.Column(db.Integer, db.ForeignKey('questions.question_id', ondelete='CASCADE'), nullable=False)
    submitted_code = db.Column(db.Text, nullable=True, default=None)
    is_correct = db.Column(db.Boolean, default=False, nullable=False)
    tests_passed = db.Column(db.Integer, default=0)
    total_tests = db.Column(db.Integer, default=0)
    time_spent_seconds = db.Column(db.Integer, default=0)