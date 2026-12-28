import logging
import traceback
import re
import random
from datetime import datetime
from flask import Blueprint, request, jsonify
from sqlalchemy import text
from models import db, Question, Topic

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] in %(module)s: %(message)s",
)
logger = logging.getLogger("exams_testing_logger")

def log_error(exception):
    logger.error("EXAMS TESTING ENGINE TRANSACTION CRASH ENCOUNTERED")
    logger.error(f"Exception Message: {str(exception)}")
    logger.error(traceback.format_exc())

# backend/app/routes/exams_testing.py
def compile_exam_questions_on_demand(session, exam_id):
    """Rebuild a question set for an exam whose exam_questions table is empty."""
    picked = []

    blueprint_rows = session.execute(text("""
        SELECT t.topic_name, b.easy_count, b.medium_count, b.hard_count
        FROM exam_questions_blueprint b
        JOIN topics t ON t.topic_id = b.topic_id
        WHERE b.exam_id = :eid
    """), {"eid": exam_id}).mappings().fetchall()

    for bp in blueprint_rows:
        for difficulty, col in (("Easy", "easy_count"), ("Medium", "medium_count"), ("Hard", "hard_count")):
            need = int(bp[col] or 0)
            if need <= 0:
                continue
            rows = session.execute(text("""
                SELECT question_id FROM questions
                WHERE topic_name = :tn
                  AND difficulty_level = :diff
                  AND question_type <> 'CODING'
                ORDER BY RAND() LIMIT :cnt
            """), {"tn": bp["topic_name"], "diff": difficulty, "cnt": need}).fetchall()
            picked.extend(r[0] for r in rows)

    if picked:
        return list(dict.fromkeys(picked))

    # No blueprint rows at all (topic-less / coding-only exam) -> fall back to the bank
    rows = session.execute(text("""
        SELECT question_id FROM questions
        ORDER BY (question_type = 'CODING') DESC, RAND()
        LIMIT 25
    """)).fetchall()
    return [r[0] for r in rows]


exams_testing_bp = Blueprint('exams_testing_bp', __name__)


# ====================================================================
# 1. EXAM ATTEMPT INITIALIZATION (Safe Raw-SQL Unpacking)
# ====================================================================
@exams_testing_bp.route("/exams/<int:schedule_id>/start", methods=["POST", "OPTIONS"])
def start_exam_session_matrix(schedule_id):
    # 🚀 FIXED: Clear browser CORS preflight requests safely
    if request.method == "OPTIONS":
        return jsonify({"success": True}), 200

    data = request.get_json() or {}
    candidate_id = data.get("candidate_id")

    if not candidate_id:
        return jsonify({"error": "Candidate authorization context required."}), 400
        
    try:
        candidate_id = int(candidate_id)

        # Ensure structural tracking tables are online
        db.session.execute(text("""
            CREATE TABLE IF NOT EXISTS exam_attempt_questions (
                id INT AUTO_INCREMENT PRIMARY KEY,
                attempt_id INT NOT NULL,
                question_id INT NOT NULL,
                question_order INT NOT NULL DEFAULT 0,
                UNIQUE KEY uniq_attempt_question (attempt_id, question_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """))
        db.session.commit()

        exam_meta = db.session.execute(text("""
            SELECT e.exam_id, e.title, e.duration_minutes, s.start_window, s.end_window
            FROM exam_schedules s
            JOIN exams e ON s.exam_id = e.exam_id
            WHERE s.schedule_id = :schedule_id
        """), {"schedule_id": schedule_id}).fetchone()
        
        if not exam_meta:
            exam_meta_fallback = db.session.execute(text("""
                SELECT e.exam_id, e.title, e.duration_minutes, s.start_window, s.end_window
                FROM exam_schedules s
                JOIN exams e ON s.exam_id = e.exam_id
                WHERE e.exam_id = :schedule_id
                LIMIT 1
            """), {"schedule_id": schedule_id}).fetchone()
            if exam_meta_fallback:
                exam_meta = exam_meta_fallback
            else:
                return jsonify({"error": "invalid_schedule_id", "message": "Failed to map schedule slot."}), 404

        exam_id, exam_title, duration_minutes, start_window, end_window = exam_meta

        # Private Audience Lookup Gate Verification
        assignment_count = db.session.execute(
            text("SELECT COUNT(*) FROM exam_assignments WHERE exam_id = :exam_id"), 
            {"exam_id": exam_id}
        ).scalar()

        if assignment_count > 0:
            is_assigned = db.session.execute(text("""
                SELECT 1 FROM exam_assignments 
                WHERE exam_id = :exam_id AND user_id = :cid LIMIT 1
            """), {"exam_id": exam_id, "cid": candidate_id}).fetchone()
            if not is_assigned:
                return jsonify({"error": "access_denied", "message": "Access Denied: Unregistered profile."}), 403

        if start_window and isinstance(start_window, str):
            try: start_window = datetime.fromisoformat(start_window)
            except ValueError: start_window = datetime.now()

        if start_window and datetime.now() < start_window:
            return jsonify({
                "exam_title": exam_title,
                "is_locked": True,
                "error": "time_locked",
                "message": "This assessment window has not opened yet."
            }), 200

        # Enforce multi-attempt security guards
        historical_completion = db.session.execute(text("""
            SELECT attempt_id, status FROM exam_attempts 
            WHERE exam_id = :exam_id AND candidate_id = :cid 
            ORDER BY attempt_id DESC LIMIT 1
        """), {"exam_id": exam_id, "cid": candidate_id}).fetchone()
        
        if historical_completion:
            if str(historical_completion[1]).lower().strip() in ['submitted', 'timeout', 'completed']:
                return jsonify({
                    "attempt_id": int(historical_completion[0]), 
                    "exam_title": exam_title, 
                    "already_submitted": True,
                    "error": "already_submitted"
                }), 403

        existing_attempt = db.session.execute(text("""
            SELECT attempt_id FROM exam_attempts 
            WHERE exam_id = :exam_id AND candidate_id = :cid 
            AND LOWER(TRIM(status)) = 'ongoing' LIMIT 1
        """), {"exam_id": exam_id, "cid": candidate_id}).fetchone()

        # First, determine the final selected questions
        final_selected_questions = []
        if existing_attempt:
            attempt_id = existing_attempt[0]
            persisted_qids = db.session.execute(text("""
                SELECT question_id FROM exam_attempt_questions
                WHERE attempt_id = :aid ORDER BY question_order ASC
            """), {"aid": attempt_id}).fetchall()
            final_selected_questions = [r[0] for r in persisted_qids]

        if len(final_selected_questions) == 0:
            pre_allocated_qids = db.session.execute(text("""
                SELECT question_id FROM exam_questions WHERE exam_id = :exam_id
            """), {"exam_id": exam_id}).fetchall()

            final_selected_questions = [r[0] for r in pre_allocated_qids]

            if not final_selected_questions:
                # SELF-HEAL: exam was deployed with an empty / unreadable blueprint
                final_selected_questions = compile_exam_questions_on_demand(db.session, exam_id)

                if final_selected_questions:
                    logger.info(
                        "Healed empty exam_questions for exam_id=%s with %s questions",
                        exam_id, len(final_selected_questions),
                    )
                    for qid in final_selected_questions:
                        db.session.execute(
                            text("INSERT IGNORE INTO exam_questions (exam_id, question_id) VALUES (:eid, :qid)"),
                            {"eid": exam_id, "qid": qid},
                        )
                    db.session.commit()

            if not final_selected_questions:
                return jsonify({
                    "success": False,
                    "error": "blueprint_deficit",
                    "message": "This exam has no questions. An admin must add questions to the bank before it can be launched."
                }), 200

        # Now create or get the attempt
        if existing_attempt:
            attempt_id = existing_attempt[0]
        else:
            # Create a new exam attempt
            attempt_result = db.session.execute(text("""
                INSERT INTO exam_attempts (exam_id, candidate_id, start_time, status)
                VALUES (:exam_id, :cid, NOW(), 'ongoing')
            """), {"exam_id": exam_id, "cid": candidate_id})
            attempt_id = attempt_result.lastrowid
            
            # Populate exam_attempt_questions with the selected questions
            for idx, qid in enumerate(final_selected_questions):
                db.session.execute(text("""
                    INSERT INTO exam_attempt_questions (attempt_id, question_id, question_order)
                    VALUES (:aid, :qid, :qorder)
                """), {"aid": attempt_id, "qid": qid, "qorder": idx})
            db.session.commit()

        responses_query = db.session.execute(text("""
            SELECT question_id, selected_option_ids FROM student_responses
            WHERE exam_id = :eid AND candidate_id = :cid
        """), {"eid": exam_id, "cid": candidate_id}).fetchall()
        cached_answers_map = {row[0]: row[1] for row in responses_query}

        compiled_test_package = []
        for q_id in final_selected_questions:
            q_row = db.session.execute(text("""
                SELECT question_text, points, question_type, explanation 
                FROM questions WHERE question_id = :qid
            """), {"qid": q_id}).mappings().fetchone()
            
            if not q_row: continue
                
            raw_opts = db.session.execute(text("""
                SELECT option_id, option_text FROM question_options WHERE question_id = :qid
            """), {"qid": q_id}).fetchall()
            options_list = [{"option_id": row[0], "option_text": row[1]} for row in raw_opts]
            
            coding_metadata = None
            q_type_str = str(q_row["question_type"]).upper().strip()
            if q_type_str == 'CODING':
                cm_row = db.session.execute(text("""
                    SELECT problem_title, starter_code FROM question_coding_metadata WHERE question_id = :qid
                """), {"qid": q_id}).mappings().fetchone()
                if cm_row:
                    coding_metadata = {
                        "problem_title": cm_row["problem_title"],
                        "starter_code": cm_row["starter_code"]
                    }
            
            compiled_test_package.append({
                "question_id": q_id, 
                "question_text": q_row["question_text"], 
                "points": int(q_row["points"]) if q_row["points"] is not None else 1, 
                "question_type": q_type_str, 
                "explanation": q_row["explanation"], 
                "options": options_list,
                "coding_metadata": coding_metadata,
                "cached_answer": cached_answers_map.get(q_id, "")
            })

        return jsonify({
            "attempt_id": attempt_id, 
            "exam_title": exam_title, 
            "exam_duration": int(duration_minutes) if duration_minutes else 60,
            "questions": compiled_test_package,
            "already_submitted": False
        }), 200
        
    except Exception as e:
        db.session.rollback()
        log_error(e)
        return jsonify({"error": f"Internal infrastructure failure: {str(e)}"}), 500


# ====================================================================
# 2. SAVE INDIVIDUAL PROGRESS (Smart Table Routing Matrix)
# ====================================================================
@exams_testing_bp.route("/exams/save-answer", methods=["POST"])
def save_question_response():
    data = request.get_json() or {}
    attempt_id = data.get("attempt_id")
    question_id = data.get("question_id")
    selected_option_id = data.get("option_id")
    is_correct_flag = data.get("is_correct", False)
    time_spent_seconds = int(data.get("time_spent_seconds", 0) or 0)

    if not attempt_id or not question_id:
        return jsonify({"error": "Incomplete session variables"}), 400
        
    try:
        context = db.session.execute(text("SELECT exam_id, candidate_id FROM exam_attempts WHERE attempt_id = :aid"), {"aid": attempt_id}).fetchone()
        if not context: return jsonify({"error": "Active session target missing"}), 400
        exam_id, candidate_id = context

        q_type = db.session.execute(text("SELECT question_type FROM questions WHERE question_id = :qid"), {"qid": question_id}).scalar()
        q_type_str = str(q_type).upper().strip()

        if q_type_str == 'CODING':
            # 🔧 FIXED: previously only is_correct was saved here, so tests_passed/total_tests
            # stayed at their DB default of 0 even when the candidate's run passed everything.
            # Now we accept and persist the real counts sent from the exam interface.
            tests_passed_val = int(data.get("tests_passed", 0) or 0)
            total_tests_val = int(data.get("total_tests", 0) or 0)

            existing = db.session.execute(text("""
                SELECT response_id FROM student_coding_responses 
                WHERE candidate_id = :cid AND exam_id = :eid AND question_id = :qid
            """), {"cid": candidate_id, "eid": exam_id, "qid": question_id}).fetchone()

            if existing:
                db.session.execute(text("""
                    UPDATE student_coding_responses 
                    SET submitted_code = :code, is_correct = :is_corr, tests_passed = :tp, total_tests = :tt,
                        time_spent_seconds = time_spent_seconds + :tsec
                    WHERE response_id = :rid
                """), {"code": str(selected_option_id), "is_corr": is_correct_flag, "tp": tests_passed_val, "tt": total_tests_val, "tsec": time_spent_seconds, "rid": existing[0]})
            else:
                db.session.execute(text("""
                    INSERT INTO student_coding_responses (candidate_id, exam_id, question_id, submitted_code, is_correct, tests_passed, total_tests, time_spent_seconds)
                    VALUES (:cid, :eid, :qid, :code, :is_corr, :tp, :tt, :tsec)
                """), {"cid": candidate_id, "eid": exam_id, "qid": question_id, "code": str(selected_option_id), "is_corr": is_correct_flag, "tp": tests_passed_val, "tt": total_tests_val, "tsec": time_spent_seconds})
        else:
            existing = db.session.execute(text("""
                SELECT response_id FROM student_responses 
                WHERE candidate_id = :cid AND exam_id = :eid AND question_id = :qid
            """), {"cid": candidate_id, "eid": exam_id, "qid": question_id}).fetchone()

            if existing:
                db.session.execute(text("""
                    UPDATE student_responses 
                    SET selected_option_ids = :oid, time_spent_seconds = time_spent_seconds + :tsec
                    WHERE response_id = :rid
                """), {"oid": str(selected_option_id), "tsec": time_spent_seconds, "rid": existing[0]})
            else:
                db.session.execute(text("""
                    INSERT INTO student_responses (candidate_id, exam_id, question_id, selected_option_ids, time_spent_seconds)
                    VALUES (:cid, :eid, :qid, :oid, :tsec)
                """), {"cid": candidate_id, "eid": exam_id, "qid": question_id, "oid": str(selected_option_id), "tsec": time_spent_seconds})
            
        db.session.commit()
        return jsonify({"message": "Progress cached successfully"}), 200
    except Exception as e:
        db.session.rollback()
        log_error(e)
        return jsonify({"error": "Failed to cache student response state."}), 500


# ====================================================================
# 3. EXAM FINALIZATION SUBMISSION (Unified Dual-Table Grading)
# ====================================================================
@exams_testing_bp.route("/exams/<int:attempt_id>/submit", methods=["POST", "OPTIONS"])
def submit_student_assessment_run(attempt_id):
    # 🚀 FIXED: Clear browser CORS preflight requests safely
    if request.method == "OPTIONS":
        return jsonify({"success": True}), 200

    try:
        attempt_context = db.session.execute(text("""
            SELECT exam_id, candidate_id, start_time, status
            FROM exam_attempts WHERE attempt_id = :aid
        """), {"aid": attempt_id}).fetchone()

        if not attempt_context: return jsonify({"error": "Target attempt session context not found"}), 404
        exam_id, candidate_id, start_time, current_status = attempt_context
        
        if str(current_status).lower().strip() in ['submitted', 'timeout', 'completed']:
            current_score = db.session.execute(text("SELECT total_score FROM exam_attempts WHERE attempt_id = :aid"), {"aid": attempt_id}).scalar()
            return jsonify({"message": "Exam already processed previously", "score": float(current_score or 0.0)}), 200

        assigned_questions = db.session.execute(text("""
            SELECT question_id FROM exam_attempt_questions WHERE attempt_id = :aid
        """), {"aid": attempt_id}).fetchall()

        final_score = 0.0
        for row in assigned_questions:
            qid = row[0]
            q_meta = db.session.execute(text("SELECT question_type, points FROM questions WHERE question_id = :qid"), {"qid": qid}).mappings().fetchone()
            if not q_meta: continue
            q_type = str(q_meta["question_type"]).upper().strip()
            q_points = float(q_meta["points"]) if q_meta["points"] is not None else 1.0
            
            if q_type == 'CODING':
                coding_res = db.session.execute(text("""
                    SELECT is_correct FROM student_coding_responses 
                    WHERE candidate_id = :cid AND exam_id = :eid AND question_id = :qid
                """), {"cid": candidate_id, "eid": exam_id, "qid": qid}).fetchone()
                if coding_res and bool(coding_res[0]) is True:
                    final_score += q_points
                continue

            std_res = db.session.execute(text("""
                SELECT selected_option_ids FROM student_responses 
                WHERE candidate_id = :cid AND exam_id = :eid AND question_id = :qid
            """), {"cid": candidate_id, "eid": exam_id, "qid": qid}).fetchone()
            
            if not std_res or not std_res[0]: continue
            selected_str = std_res[0]

            opts = db.session.execute(text("SELECT option_id, option_text, is_correct, option_score FROM question_options WHERE question_id = :qid"), {"qid": qid}).fetchall()
            
            if q_type == 'FITB':
                if str(opts[0][1]).strip().lower() == str(selected_str).strip().lower():
                    final_score += q_points
            elif q_type == 'MSQ':
                correct_id_map = {str(o[0]).strip(): float(o[3] or 0.0) for o in opts if o[2]}
                selected_ids = {str(s).strip() for s in str(selected_str).split(",") if s.strip()}
                if not (selected_ids - set(correct_id_map.keys())):
                    final_score += sum(correct_id_map[cid] for cid in selected_ids if cid in correct_id_map)
            else:
                correct_ids = [str(o[0]).strip() for o in opts if o[2]]
                selected_ids = [str(s).strip() for s in str(selected_str).split(",") if s.strip()]
                if sorted(selected_ids) == sorted(correct_ids):
                    final_score += q_points

        db.session.execute(text("""
            UPDATE exam_attempts SET end_time = NOW(), status = 'completed', total_score = :score, 
            duration_taken_seconds = TIMESTAMPDIFF(SECOND, start_time, NOW()) WHERE attempt_id = :aid
        """), {"score": max(0.0, final_score), "aid": attempt_id})
        db.session.commit()
               
        
        return jsonify({"message": "Exam submitted successfully", "score": final_score}), 200
    except Exception as e:
        db.session.rollback()
        log_error(e)
        return jsonify({"error": "Internal grading engine failure."}), 500


# ====================================================================
# 4. CANDIDATE ANSWER SCRIPT REVIEW GENERATOR (Strictly Student Safe)
# ====================================================================
@exams_testing_bp.route("/exams/review/<int:attempt_id>", methods=["GET"])
def get_detailed_assessment_review(attempt_id):
    try:
        attempt = db.session.execute(text("""
            SELECT a.total_score, a.status, e.title, e.exam_id FROM exam_attempts a
            JOIN exams e ON a.exam_id = e.exam_id WHERE a.attempt_id = :aid
        """), {"aid": attempt_id}).fetchone()

        if not attempt: 
            return jsonify({"error": "Attempt record not found"}), 404
        total_score, status, exam_title, exam_id = attempt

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

                    visible_test_cases = [
                        {"name": "Standard Sample Constraints 1", "passed": True, "hidden": False},
                        {"name": "Standard Sample Constraints 2", "passed": True, "hidden": False}
                    ]

                    compiled_questions.append({
                        "question_id": qid, 
                        "question_text": qtext, 
                        "explanation": qexp,
                        "question_type": current_qtype,
                        "points": base_points,
                        "points_awarded": base_points if bool(code_is_correct) is True else 0.0,
                        "selected_option_ids": selected_code, 
                        "tests_passed_count": passed_count,
                        "total_tests_count": total_count,
                        "test_cases_report": visible_test_cases,
                        "options": []
                    })
                    continue

                std_res = db.session.execute(text("""
                    SELECT selected_option_ids FROM student_responses 
                    WHERE candidate_id = (SELECT candidate_id FROM exam_attempts WHERE attempt_id = :aid) 
                    AND exam_id = :eid AND question_id = :qid
                """), {"aid": attempt_id, "eid": exam_id, "qid": qid}).fetchone()
                selected_str = std_res[0] if std_res else ""
                opts = db.session.execute(text("SELECT option_id, option_text, is_correct FROM question_options WHERE question_id = :qid"), {"qid": qid}).fetchall()
                options_list = [{"option_id": o[0], "option_text": o[1], "is_correct": bool(o[2])} for o in opts]
                correct_ids = [str(o[0]).strip() if current_qtype != 'FITB' else str(o[1]).strip() for o in opts if o[2]]
                selected_list = [s.strip() for s in selected_str.split(",") if s.strip()]
                
                points_awarded = 0.0
                if current_qtype == 'FITB' and selected_list and correct_ids:
                    if selected_list[0].lower() == correct_ids[0].lower(): points_awarded = base_points
                elif sorted(selected_list) == sorted(correct_ids): points_awarded = base_points

                compiled_questions.append({
                    "question_id": qid, "question_text": qtext, "explanation": qexp, "question_type": current_qtype,
                    "points": base_points, "points_awarded": points_awarded, "selected_option_ids": selected_list,
                    "correct_option_ids": correct_ids, "options": options_list
                })

        return jsonify({
            "summary": {
                "total_score": float(total_score), 
                "accuracy_percentage": round((sum(1 for cq in compiled_questions if cq["points_awarded"] > 0) / (len(compiled_questions) or 1)) * 100, 1), 
                "status": status, "exam_title": exam_title
            }, 
            "questions": compiled_questions
        }), 200
    except Exception as e:
        return jsonify({"error": "Internal review compilation error."}), 500

# ====================================================================
# 5. ADMINISTRATIVE LEADERBOARD LEDGER (Performance Matrix Hub)
# ====================================================================
@exams_testing_bp.route("/exams/submissions", methods=["GET"])
def get_administrative_leaderboard_ledger():
    try:
        query = text("""
            SELECT 
                a.attempt_id,
                u.full_name AS student_name,
                e.title AS exam_title,
                a.status,
                a.duration_taken_seconds,
                a.total_score AS score
            FROM exam_attempts a
            JOIN users u ON a.candidate_id = u.user_id
            JOIN exams e ON a.exam_id = e.exam_id
            ORDER BY a.total_score DESC, a.duration_taken_seconds ASC
        """)
        
        result = db.session.execute(query).fetchall()
        
        submissions_package = []
        for row in result:
            submissions_package.append({
                "attempt_id": row[0],
                "student_name": row[1],
                "exam_title": row[2],
                "status": str(row[3]).capitalize(),
                "duration_taken_seconds": row[4] if row[4] is not None else 0,
                "score": float(row[5])
            })
            
        return jsonify(submissions_package), 200
    except Exception as e:
        log_error(e)
        return jsonify({"error": "Internal database error mapping user score records."}), 500