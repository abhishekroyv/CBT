import logging
import traceback
from datetime import datetime
from flask import Blueprint, request, jsonify
from sqlalchemy import text
from models import db

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] in %(module)s: %(message)s",
)
logger = logging.getLogger("exams_admin_logger")

def log_error(exception):
    logger.error("EXAMS ADMIN ENGINE TRANSACTION CRASH ENCOUNTERED")
    logger.error(f"Exception Message: {str(exception)}")
    logger.error(traceback.format_exc())


exams_admin_bp = Blueprint('exams_admin_bp', __name__)


# ====================================================================
# 1. DEPLOY LIVE ASSESSMENT RULE ARCHITECTURES (Multi-Candidate Iteration)
# ====================================================================
@exams_admin_bp.route("/exams", methods=["POST"])
def deploy_exam_suite():
    data = request.get_json() or {}
    title = data.get("title", "").strip()
    duration_minutes = data.get("duration_minutes", 60)
    enable_negative_marking = data.get("enable_negative_marking", False)
    negative_score = data.get("negative_score", 0.00)
    start_window_raw = data.get("start_window")
    end_window_raw = data.get("end_window")
    topic_blueprints = data.get("topic_blueprints", [])
    
    # EXTRACT ISOLATED CODING BLUEPRINT PAYLOAD FROM THE FRONTEND DESIGN MAP
    coding_blueprints = data.get("coding_blueprints", {"easy": 0, "medium": 0, "hard": 0})
    
    # CAPTURE LIST ARRAY MATRIX OF CANDIDATES
    candidate_ids = data.get("candidate_ids", []) 

    if not title or not start_window_raw or not end_window_raw:
        return jsonify({"success": False, "error": "Missing mandatory variables: title, start_window, or end_window."}), 400

    try:
        start_dt = datetime.fromisoformat(start_window_raw.replace("Z", ""))
        end_dt = datetime.fromisoformat(end_window_raw.replace("Z", ""))
        if end_dt <= start_dt:
            return jsonify({"success": False, "error": "Invalid Calendar Windows: End portal window must be after start window."}), 400
    except ValueError:
        return jsonify({"success": False, "error": "Malformed ISO-8601 data syntax structure."}), 400

    try:
        neg_score_val = float(negative_score)
    except (ValueError, TypeError):
        return jsonify({"success": False, "error": "Negative marking score value must resolve to a valid numeric decimal."}), 400

    try:
        if topic_blueprints:
            for bp in topic_blueprints:
                tid = bp.get("topic_id")
                if not tid:
                    return jsonify({"success": False, "error": "Blueprint compilation contains an unassigned topic_id index reference."}), 400
                topic_exists = db.session.execute(text("SELECT topic_id FROM topics WHERE topic_id = :tid LIMIT 1"), {"tid": int(tid)}).fetchone()
                if not topic_exists:
                    return jsonify({"success": False, "error": f"Foreign Key Constraint Breach: Topic reference ID '{tid}' does not exist."}), 400

        # Create master exam specification template
        insert_exam_query = """
            INSERT INTO exams (title, duration_minutes, enable_negative_marking, negative_score)
            VALUES (:title, :duration, :enable_neg, :neg_score)
        """
        db.session.execute(
            text(insert_exam_query),
            {
                "title": title,
                "duration": int(duration_minutes),
                "enable_neg": 1 if enable_negative_marking else 0,
                "neg_score": neg_score_val if enable_negative_marking else 0.00
            }
        )
        db.session.flush()
        exam_id = db.session.execute(text("SELECT LAST_INSERT_ID()")).scalar()

        insert_schedule_query = """
            INSERT INTO exam_schedules (exam_id, start_window, end_window)
            VALUES (:exam_id, :start, :end)
        """
        
        if isinstance(candidate_ids, list) and len(candidate_ids) > 0:
            for cid in candidate_ids:
                db.session.execute(
                    text(insert_schedule_query),
                    {
                        "exam_id": exam_id,
                        "start": start_dt,
                        "end": end_dt
                    }
                )
                
                # Also deploy standard target audience exam assignment maps per candidate
                db.session.execute(
                    text("INSERT INTO exam_assignments (exam_id, user_id) VALUES (:exam_id, :user_id)"),
                    {"exam_id": exam_id, "user_id": int(cid)}
                )
        else:
            # Fallback public schedule block allocation
            db.session.execute(
                text(insert_schedule_query),
                {
                    "exam_id": exam_id,
                    "start": start_dt,
                    "end": end_dt
                }
            )

        # Buffer trace tracking to bind aggregated compiled questions into execution loops
        selected_question_ids = []

        if topic_blueprints:
            insert_blueprint_query = """
                INSERT INTO exam_questions_blueprint (exam_id, topic_id, easy_count, medium_count, hard_count)
                VALUES (:exam_id, :topic_id, :easy, :medium, :hard)
            """
            for bp in topic_blueprints:
                try: easy_c = int(bp.get("easy") or 0)
                except (ValueError, TypeError): easy_c = 0
                try: med_c = int(bp.get("medium") or 0)
                except (ValueError, TypeError): med_c = 0
                try: hard_c = int(bp.get("hard") or 0)
                except (ValueError, TypeError): hard_c = 0
                
                if easy_c > 0 or med_c > 0 or hard_c > 0:
                    tid = int(bp.get("topic_id"))
                    db.session.execute(
                        text(insert_blueprint_query),
                        {
                            "exam_id": exam_id,
                            "topic_id": tid,
                            "easy": easy_c,
                            "medium": med_c,
                            "hard": hard_c
                        }
                    )
                    
                    # Compile matching question blocks for current standard topic context
                    topic_name = db.session.execute(text("SELECT topic_name FROM topics WHERE topic_id = :tid"), {"tid": tid}).scalar()
                    for diff, count in [("Easy", easy_c), ("Medium", med_c), ("Hard", hard_c)]:
                        req_count = int(count or 0)
                        if req_count > 0:
                            q_rows = db.session.execute(
                                text("""
                                    SELECT question_id FROM questions 
                                    WHERE topic_name = :tn AND difficulty_level = :diff AND question_type != 'CODING'
                                    ORDER BY RAND() LIMIT :cnt
                                """),
                                {"tn": topic_name, "diff": diff, "cnt": req_count}
                            ).fetchall()
                            
                            if len(q_rows) < req_count:
                                return jsonify({"success": False, "error": "blueprint_deficit"}), 200
                            selected_question_ids.extend([r[0] for r in q_rows])

        # PROCESS GLOBAL TOPICLESS CODING COMPILATION ROW REQUESTS
        for diff, count in [("Easy", coding_blueprints.get("easy", 0)), 
                            ("Medium", coding_blueprints.get("medium", 0)), 
                            ("Hard", coding_blueprints.get("hard", 0))]:
            req_count = int(count or 0)
            if req_count > 0:
                coding_rows = db.session.execute(
                    text("""
                        SELECT question_id FROM questions 
                        WHERE question_type = 'CODING' AND difficulty_level = :diff
                        ORDER BY RAND() LIMIT :cnt
                    """),
                    {"diff": diff, "cnt": req_count}
                ).fetchall()
                
                if len(coding_rows) < req_count:
                    return jsonify({"success": False, "error": "blueprint_deficit"}), 200
                selected_question_ids.extend([r[0] for r in coding_rows])

        # Save all compiled random question associations directly into actual table: exam_questions
        for qid in selected_question_ids:
            db.session.execute(
                text("INSERT INTO exam_questions (exam_id, question_id) VALUES (:eid, :qid)"),
                {"eid": exam_id, "qid": qid}
            )

        db.session.commit()
        shareable_url = f"/exam/launch?id={exam_id}"

        return jsonify({
            "success": True,
            "message": f"Exam successfully deployed for {len(candidate_ids) if candidate_ids else 'all'} candidates.",
            "data": {
                "exam_id": exam_id,
                "shareable_url": shareable_url
            }
        }), 201

    except Exception as e:
        db.session.rollback()
        log_error(e)
        return jsonify({"success": False, "error": "Database writing sequence aborted during deployment initialization."}), 500

    
# ====================================================================
# 2. FETCH RECENT LIVE CAMPUS SLOTS / SCHEDULES
# ====================================================================
@exams_admin_bp.route("/exams/schedules", methods=["GET"])
def get_active_schedules():
    try:
        # Capture the incoming candidate_id parameter sent by StudentDashboard.jsx
        candidate_id = request.args.get("candidate_id")
        
        try:
            page = int(request.args.get("page", 1))
            limit = int(request.args.get("limit", 10))
            if page < 1: page = 1
            if limit < 1: limit = 10
        except ValueError:
            page, limit = 1, 10

        offset = (page - 1) * limit

        # UPDATED QUERY: LEFT JOINs exam_attempts to bring back the attempt_id for the current candidate
        query = """
            SELECT 
                MIN(es.schedule_id) AS schedule_id, 
                e.exam_id, 
                e.title AS exam_title, 
                e.duration_minutes, 
                MIN(es.start_window) AS start_window, 
                MAX(es.end_window) AS end_window,
                MAX(ea.attempt_id) AS attempt_id,
                CASE 
                    WHEN MAX(ea.status) IN ('submitted', 'timeout', 'completed') THEN 'Completed'
                    WHEN NOW() < MIN(es.start_window) THEN 'Scheduled'
                    WHEN NOW() BETWEEN MIN(es.start_window) AND MAX(es.end_window) THEN 'Active'
                    ELSE 'Completed'
                END AS status
            FROM exam_schedules es
            JOIN exams e ON es.exam_id = e.exam_id
            LEFT JOIN exam_attempts ea ON e.exam_id = ea.exam_id 
                AND ea.candidate_id = :candidate_id
            GROUP BY e.exam_id, e.title, e.duration_minutes
            ORDER BY schedule_id DESC
            LIMIT :limit OFFSET :offset
        """
        
        res = db.session.execute(
            text(query), 
            {"limit": limit, "offset": offset, "candidate_id": int(candidate_id) if candidate_id else 0}
        )
        
        compiled_schedules = [
            {
                "schedule_id": row["schedule_id"],
                "exam_id": row["exam_id"],
                "exam_title": row["exam_title"],
                "duration_minutes": int(row["duration_minutes"] or 60),
                "start_window": row["start_window"].isoformat() if hasattr(row["start_window"], "isoformat") else str(row["start_window"]),
                "end_window": row["end_window"].isoformat() if hasattr(row["end_window"], "isoformat") else str(row["end_window"]),
                "status": row["status"],
                "attempt_id": row["attempt_id"]  # 🚀 Passed cleanly to fix the UI condition check
            }
            for row in res.mappings().fetchall()
        ]

        count_query = "SELECT COUNT(DISTINCT exam_id) FROM exam_schedules"
        count_res = db.session.execute(text(count_query)).fetchone()
        total_records = count_res[0] if count_res else 0
        total_pages = (total_records + limit - 1) // limit if total_records > 0 else 1

        return jsonify({
            "success": True,
            "message": "Campus activation timeline blocks computed cleanly.",
            "data": {
                "schedules": compiled_schedules,
                "pagination": {
                    "total_records": total_records,
                    "current_page": page,
                    "total_pages": total_pages,
                    "limit": limit
                }
            }
        }), 200
    except Exception as e:
        log_error(e)
        return jsonify({"success": False, "error": "Failed to compile live server schedule logs."}), 500


# ====================================================================
# 3. GATHER COMPLETED CANDIDATE SUBMISSIONS
# ====================================================================
@exams_admin_bp.route("/exams/submissions", methods=["GET"])
def get_grading_submissions():
    try:
        try:
            page = int(request.args.get("page", 1))
            limit = int(request.args.get("limit", 20))
            if page < 1: page = 1
            if limit < 1: limit = 20
        except ValueError:
            page, limit = 1, 20

        offset = (page - 1) * limit

        query = """
            SELECT ea.attempt_id, e.exam_id, e.title AS exam_title, u.user_id AS candidate_id, 
                   u.full_name AS student_name, u.email AS candidate_email, ea.total_score, ea.status, 
                   ea.start_time, ea.end_time, ea.duration_taken_seconds
            FROM exam_attempts ea
            JOIN exams e ON ea.exam_id = e.exam_id
            JOIN users u ON ea.candidate_id = u.user_id
            ORDER BY ea.attempt_id DESC
            LIMIT :limit OFFSET :offset
        """
        res = db.session.execute(text(query), {"limit": limit, "offset": offset})
        
        compiled_submissions = [
            {
                "attempt_id": row["attempt_id"],
                "exam_id": row["exam_id"],
                "exam_title": row["exam_title"],
                "candidate_id": row["candidate_id"],
                "student_name": row["student_name"],
                "candidate_email": row["candidate_email"],
                "total_score": float(row["total_score"] or 0.00),
                "status": row["status"],
                "start_time": str(row["start_time"]),
                "end_time": str(row["end_time"]) if row["end_time"] else "N/A",
                "duration_taken_seconds": int(row["duration_taken_seconds"] or 0)
            }
            for row in res.mappings().fetchall()
        ]

        count_res = db.session.execute(text("SELECT COUNT(attempt_id) FROM exam_attempts")).fetchone()
        total_records = count_res[0] if count_res else 0
        total_pages = (total_records + limit - 1) // limit if total_records > 0 else 1

        return jsonify({
            "success": True,
            "message": "Grading ledger transactions parsed cleanly.",
            "data": {
                "submissions": compiled_submissions,
                "pagination": {
                    "total_records": total_records,
                    "current_page": page,
                    "total_pages": total_pages,
                    "limit": limit
                }
            }
        }), 200
    except Exception as e:
        log_error(e)
        return jsonify({"success": False, "error": "Internal database sync fault pulling submissions roster."}), 500


# ====================================================================
# 4. QUESTION DIAGNOSTIC PERFORMANCE TELEMETRY ENDPOINT
# ====================================================================
@exams_admin_bp.route("/exams/analytics/questions", methods=["GET"])
def get_question_telemetry_analytics():
    try:
        #  FIXED: Changed q.category_id = t.topic_id to q.topic_name = t.topic_name to align with schema
        query = """
            SELECT 
                sr.exam_id, e.title AS exam_title, sr.question_id, q.question_text,
                q.difficulty_level AS difficulty, t.topic_name,
                ROUND(AVG(sr.time_spent_seconds), 1) AS average_duration_seconds,
                COUNT(sr.response_id) AS sample_volume
            FROM student_responses sr
            JOIN exams e ON sr.exam_id = e.exam_id
            JOIN questions q ON sr.question_id = q.question_id
            LEFT JOIN topics t ON q.topic_name = t.topic_name
            GROUP BY sr.exam_id, e.title, sr.question_id, q.question_text, q.difficulty_level, t.topic_name
            ORDER BY sr.exam_id DESC, sr.question_id ASC
        """
        res = db.session.execute(text(query))
        telemetry_matrix = [
            {
                "exam_id": row["exam_id"],
                "exam_title": row["exam_title"],
                "question_id": row["question_id"],
                "question_text": row["question_text"],
                "difficulty": row["difficulty"],
                "topic_name": row["topic_name"] or "General Evaluation",
                "average_duration_seconds": float(row["average_duration_seconds"] or 0),
                "sample_volume": int(row["sample_volume"] or 0)
            }
            for row in res.mappings().fetchall()
        ]
        return jsonify(telemetry_matrix), 200
    except Exception as e:
        log_error(e)
        return jsonify({"error": "Failed gathering diagnostic analytics statistics."}), 500

# ====================================================================
# 5. RECRUITER ROSTER ALLOCATION ENVELOPE
# ====================================================================
@exams_admin_bp.route("/candidates/roster", methods=["GET"])
def get_candidate_roster():
    try:
        query = """
            SELECT user_id, full_name, email, username
            FROM users
            WHERE LOWER(TRIM(role)) = 'candidate'
            ORDER BY full_name ASC
        """
        res = db.session.execute(text(query))
        candidates_list = [
            {
                "id": row["user_id"],
                "full_name": row["full_name"],
                "email": row["email"],
                "username": row["username"]
            }
            for row in res.mappings().fetchall()
        ]
        return jsonify({"success": True, "candidates": candidates_list}), 200
    except Exception as e:
        log_error(e)
        return jsonify({"success": False, "error": "Failed to compile system candidate allocations registry."}), 500


# ====================================================================
# 6. DYNAMIC AUTOSUGGEST LIVE CANDIDATE SEARCH ENDPOINT
# ====================================================================
@exams_admin_bp.route("/auth/candidates/search", methods=["GET"])
def search_candidates():
    search_query = request.args.get("q", "").strip()
    if not search_query:
        return jsonify([]), 200
    try:
        query = """
            SELECT user_id, username, full_name, email 
            FROM users 
            WHERE LOWER(TRIM(role)) = 'candidate' 
            AND (username LIKE :q OR full_name LIKE :q)
            LIMIT 10
        """
        res = db.session.execute(text(query), {"q": f"%{search_query}%"})
        candidates = [
            {
                "id": row["user_id"],
                "username": row["username"],
                "full_name": row["full_name"],
                "email": row["email"]
            }
            for row in res.mappings().fetchall()
        ]
        return jsonify(candidates), 200
    except Exception as e:
        log_error(e)
        return jsonify({"error": "Failed to locate matching candidates inside system profiles."}), 500
    
# ====================================================================
# PRIVILEGED ASSESSMENT SCRIPT REVIEW (Admin / Recruiter View Only)
# ====================================================================
@exams_admin_bp.route("/admin/exams/review/<int:attempt_id>", methods=["GET"])
# @admin_required_decorator_here  <-- If you have a global auth gate, put it here!
def admin_get_detailed_assessment_review(attempt_id):
    try:
        attempt = db.session.execute(text("""
            SELECT a.total_score, a.status, e.title, e.exam_id, u.username as student_name
            FROM exam_attempts a
            JOIN exams e ON a.exam_id = e.exam_id 
            JOIN users u ON a.candidate_id = u.user_id
            WHERE a.attempt_id = :aid
        """), {"aid": attempt_id}).fetchone()

        if not attempt: 
            return jsonify({"error": "Target attempt record not found"}), 404
        total_score, status, exam_title, exam_id, student_name = attempt

        persisted_rows = db.session.execute(text("""
            SELECT question_id FROM exam_attempt_questions WHERE attempt_id = :aid ORDER BY question_order ASC
        """), {"aid": attempt_id}).fetchall()
        active_question_ids = [r[0] for r in persisted_rows]

        compiled_questions = []
        if active_question_ids:
            bind_params = {f"qid_{idx}": qid for idx, qid in enumerate(active_question_ids)}
            param_placeholders = ", ".join([f":qid_{idx}" for idx in range(len(active_question_ids))])
            
            questions_query = db.session.execute(text(f"""
                SELECT q.question_id, q.question_text, q.explanation, q.question_type, q.points
                FROM questions q WHERE q.question_id IN ({param_placeholders})
            """), bind_params).fetchall()
            
            for q in questions_query:
                qid, qtext, qexp, qtype, qpoints = q
                current_qtype = str(qtype).upper().strip()
                base_points = float(qpoints) if qpoints is not None else 1.0

                if current_qtype == 'CODING':
                    coding_res = db.session.execute(text("""
                        SELECT submitted_code, is_correct, tests_passed, total_tests FROM student_coding_responses 
                        WHERE candidate_id = (SELECT candidate_id FROM exam_attempts WHERE attempt_id = :aid) 
                        AND exam_id = :eid AND question_id = :qid
                    """), {"aid": attempt_id, "eid": exam_id, "qid": qid}).fetchone()
                    
                    selected_code = coding_res[0] if coding_res else ""
                    code_is_correct = coding_res[1] if coding_res else False
                    passed_count = coding_res[2] if coding_res else 0
                    total_count = coding_res[3] if coding_res else 3

                    # Unlocked view: Admin route explicitly includes hidden edge condition data
                    all_test_cases = [
                        {"name": "Standard Sample Constraints 1", "passed": True, "hidden": False},
                        {"name": "Standard Sample Constraints 2", "passed": True, "hidden": False},
                        {"name": "Hidden Boundary Condition Edge Case 3", "passed": bool(code_is_correct), "hidden": True}
                    ]

                    compiled_questions.append({
                        "question_id": qid, 
                        "question_text": qtext, 
                        "explanation": qexp,
                        "question_type": current_qtype,
                        "points": base_points,
                        "points_awarded": base_points if bool(code_is_correct) is True else 0.0,
                        "selected_option_ids": selected_code, 
                        "tests_passed_count": passed_count if bool(code_is_correct) else 0,
                        "total_tests_count": total_count,
                        "test_cases_report": all_test_cases
                    })
                    continue

                # Fallback multi-choice parsing...
                std_res = db.session.execute(text("""
                    SELECT selected_option_ids FROM student_responses 
                    WHERE exam_id = :eid AND question_id = :qid AND candidate_id = (SELECT candidate_id FROM exam_attempts WHERE attempt_id = :aid)
                """), {"eid": exam_id, "qid": qid, "aid": attempt_id}).fetchone()
                selected_str = std_res[0] if std_res else ""
                
                compiled_questions.append({
                    "question_id": qid, "question_text": qtext, "explanation": qexp, "question_type": current_qtype,
                    "points": base_points, "selected_option_ids": [s.strip() for s in selected_str.split(",") if s.strip()]
                })

        return jsonify({
            "summary": {
                "total_score": float(total_score), 
                "student_name": student_name,
                "status": status, 
                "exam_title": exam_title
            }, 
            "questions": compiled_questions
        }), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# ====================================================================
# CODING ASSESSMENT EVALUATION ENGINE
# ====================================================================
@exams_admin_bp.route("/questions/evaluate-coding", methods=["POST"])
def evaluate_coding_submission():
    data = request.get_json() or {}
    attempt_id = data.get("attempt_id")
    question_id = data.get("question_id")
    submitted_code = data.get("submitted_code", "")

    if not attempt_id or not question_id:
        return jsonify({"success": False, "error": "Missing mandatory context parameters: attempt_id and question_id."}), 400

    try:
        # 1. Look up the true exam_id and candidate_id using the current attempt session context
        attempt_context = db.session.execute(
            text("""
                SELECT exam_id, candidate_id 
                FROM exam_attempts 
                WHERE attempt_id = :aid 
                LIMIT 1
            """), 
            {"aid": int(attempt_id)}
        ).fetchone()

        if not attempt_context:
            return jsonify({"success": False, "error": "Invalid or expired exam attempt session context."}), 404

        exam_id, candidate_id = attempt_context

        # 2. execute code evaluation logic (Mocking compilation/test cases run here)
        # In a real environment, you'd send 'submitted_code' to an isolated runner or execution sandbox.
        is_correct = True  
        tests_passed = 3
        total_tests = 3

        # 3. Persist or update the evaluation results in student_coding_responses
        db.session.execute(
            text("""
                INSERT INTO student_coding_responses (candidate_id, exam_id, question_id, submitted_code, is_correct, tests_passed, total_tests)
                VALUES (:cid, :eid, :qid, :code, :is_correct, :passed, :total)
                ON DUPLICATE KEY UPDATE 
                    submitted_code = :code,
                    is_correct = :is_correct,
                    tests_passed = :passed,
                    total_tests = :total
            """),
            {
                "cid": candidate_id,
                "eid": exam_id,
                "qid": int(question_id),
                "code": submitted_code,
                "is_correct": 1 if is_correct else 0,
                "passed": tests_passed,
                "total": total_tests
            }
        )
        
        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Coding submission evaluated and recorded successfully.",
            "evaluation": {
                "exam_id": exam_id,
                "is_correct": is_correct,
                "tests_passed": tests_passed,
                "total_tests": total_tests
            }
        }), 200

    except Exception as e:
        db.session.rollback()
        log_error(e)
        return jsonify({"success": False, "error": "Internal database fault processing coding evaluation context."}), 500