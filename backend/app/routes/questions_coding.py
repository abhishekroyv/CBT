import logging
import traceback
import sys
import subprocess
import tempfile
import os
import json
import time
import ast
from flask import Blueprint, request, jsonify
from sqlalchemy import text
from models import db

# Configuration of persistent system logs
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] in %(module)s: %(message)s")
logger = logging.getLogger("questions_coding_logger")

questions_coding_bp = Blueprint('questions_coding_bp', __name__)

# ====================================================================
# SECURE SANDBOXED CODE EVALUATION CORE ENGINE (HARDENED REFACTOR)
# ====================================================================
def validate_security_profile(code_str: str) -> tuple[bool, str]:
    """
    Statically analyzes the AST representation of the submitted code string
    to block runtime environment attacks, dangerous imports, and system file I/O operations.
    """
    ALLOWED_MODULES = {"math", "cmath", "string", "collections", "itertools", "functools", "heapq", "bisect"}
    try:
        tree = ast.parse(code_str)
    except SyntaxError as e:
        return False, f"SyntaxError: {str(e)}"

    for node in ast.walk(tree):
        # Intercept and restrict dangerous imports
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            for alias in node.names:
                base_mod = alias.name.split('.')[0]
                if base_mod not in ALLOWED_MODULES:
                    return False, f"SecurityError: Import of module '{base_mod}' is restricted."

        # Intercept call chains trying to invoke high-risk global/built-in objects
        if isinstance(node, ast.Name) and node.id in {'eval', 'exec', 'open', 'compile', 'globals', 'locals', 'input'}:
            if isinstance(getattr(node, 'ctx', None), ast.Load):
                return False, f"SecurityError: Call to restricted built-in identifier '{node.id}' detected."

        # Intercept property inspection tricks used for object escaping
        if isinstance(node, ast.Attribute) and node.attr in {'__subclasses__', '__builtins__', '__code__', '__globals__'}:
            return False, f"SecurityError: Restricted meta-attribute reference '{node.attr}' detected."

    return True, ""

def verify_target_function(code_str: str, expected_func: str) -> bool:
    """
    Checks the entry tree to verify if the requested function definition is declared.
    """
    try:
        tree = ast.parse(code_str)
        return any(isinstance(node, ast.FunctionDef) and node.name == expected_func for node in tree.body)
    except Exception:
        return False

def deep_compare_structures(actual, expected, tolerance=1e-5) -> bool:
    """
    Recursively evaluates equivalence structurally between candidate returns and target database keys.
    """
    if isinstance(actual, (int, float)) and isinstance(expected, (int, float)):
        return abs(actual - expected) <= tolerance
    if isinstance(actual, list) and isinstance(expected, list):
        if len(actual) != len(expected):
            return False
        return all(deep_compare_structures(a, e, tolerance) for a, e in zip(actual, expected))
    if isinstance(actual, dict) and isinstance(expected, dict):
        if len(actual) != len(expected):
            return False
        return all(k in expected and deep_compare_structures(actual[k], expected[k], tolerance) for k in actual)
    return str(actual).strip() == str(expected).strip()

def execute_sandbox_code(submitted_code, expected_func, test_cases, time_limit=5):
    """
    Securely executes submitted Python code against a set of test cases
    using an isolated secondary subprocess harness.
    """
    total_count = len(test_cases)
    if total_count == 0:
        return "VALIDATION_ERROR", 0, 0, 0.0, "No test cases configured for this question."

    # 1. Input Test Case Validation
    for idx, tc in enumerate(test_cases):
        if 'input_data' not in tc or 'expected_output' not in tc:
            return "VALIDATION_ERROR", 0, total_count, 0.0, f"Malformed test case structural context at index {idx+1}."

    # 2. Static Code Profiling
    is_safe, sec_err = validate_security_profile(submitted_code)
    if not is_safe:
        return "SECURITY_ERROR", 0, total_count, 0.0, sec_err

    # 3. Targeted Entry-Point Validation
    if not verify_target_function(submitted_code, expected_func):
        return "VALIDATION_ERROR", 0, total_count, 0.0, f"EntryPointError: Expected function definition '{expected_func}' was not found."

    # 4. Synthesize the Isolated Subprocess Test Harness Script
    harness_lines = [
        "import sys",
        "import json",
        "import ast",
        "",
        submitted_code,
        "",
        "BOUNDARY_TOKEN = '===HARNESS_JSON_BOUNDARY==='",
        f"cases_payload = {repr(test_cases)}",
        "harness_results = []",
        "",
        "for tc in cases_payload:",
        "    try:",
        "        raw_input = tc['input_data']",
        "        parsed_args = None",
        "        # Attempt 1: original single-line / comma-separated parse",
        "        try:",
        "            parsed_args = ast.literal_eval(f'[{raw_input}]')",
        "        except Exception:",
        "            parsed_args = None",
        "        # Attempt 2: newline-separated arguments (one arg per line)",
        "        if parsed_args is None:",
        "            try:",
        "                _joined = ','.join(_ln.strip() for _ln in raw_input.splitlines() if _ln.strip() != '')",
        "                parsed_args = ast.literal_eval(f'[{_joined}]')",
        "            except Exception:",
        "                parsed_args = None",
        "        # Attempt 3: treat entire raw_input as a single literal argument",
        "        if parsed_args is None:",
        "            parsed_args = [ast.literal_eval(raw_input)]",
        "",
        "        if len(parsed_args) == 1 and isinstance(parsed_args[0], list):",
        f"            res = {expected_func}(parsed_args[0])",
        "        else:",
        f"            res = {expected_func}(*parsed_args)",
        "",
        "        harness_results.append({'success': True, 'output': res})",
        "    except Exception as e:",
        "        harness_results.append({'success': False, 'error': f'{type(e).__name__}: {str(e)}'})",
        "",
        "sys.stdout.write(f'\\n{BOUNDARY_TOKEN}\\n' + json.dumps(harness_results) + '\\n')",
        "sys.stdout.flush()",
        "sys.exit(0)"
    ]
    harness_code = "\n".join(harness_lines)

    temp_file_path = ""
    try:
        with tempfile.NamedTemporaryFile(suffix=".py", mode="w", encoding="utf-8", delete=False) as tmp:
            tmp.write(harness_code)
            temp_file_path = tmp.name

        start_time = time.perf_counter()
        proc = subprocess.Popen(
            [sys.executable, "-I", temp_file_path],  # Run in isolated mode to ignore local user site-packages
            stdout=subprocess.PIPE, 
            stderr=subprocess.PIPE, 
            text=True
        )
        
        try:
            stdout_data, stderr_data = proc.communicate(timeout=time_limit)
            execution_time = round(time.perf_counter() - start_time, 3)
        except subprocess.TimeoutExpired:
            proc.kill()
            stdout_data, stderr_data = proc.communicate()
            execution_time = round(time.perf_counter() - start_time, 3)
            return "TIMEOUT", 0, total_count, execution_time, f"Process execution killed: Exceeded {time_limit}s limit."

        if proc.returncode != 0:
            error_msg = stderr_data.strip() or stdout_data.strip()
            status = "SYNTAX_ERROR" if "SyntaxError" in error_msg else "RUNTIME_ERROR"
            return status, 0, total_count, execution_time, error_msg

        # Isolate outputs from candidate print strings cleanly
        boundary_token = "===HARNESS_JSON_BOUNDARY==="
        if boundary_token not in stdout_data:
            return "RUNTIME_ERROR", 0, total_count, execution_time, "Execution sandbox error: Missing target JSON formatting boundaries."

        _, json_payload = stdout_data.split(boundary_token, 1)
        try:
            output_results = json.loads(json_payload.strip())
        except Exception:
            return "RUNTIME_ERROR", 0, total_count, execution_time, "Execution tracking crashed: Invalid response payload mapping structure."

        if len(output_results) != total_count:
            return "RUNTIME_ERROR", 0, total_count, execution_time, "Harness evaluation counts tracking structural matrix fault."

        passed_count = 0
        for idx, tc in enumerate(test_cases):
            run_item = output_results[idx]
            if not run_item['success']:
                return "RUNTIME_ERROR", passed_count, total_count, execution_time, f"Failed at Runtime on test case {idx+1}: {run_item['error']}"
            
            # Structural data evaluation mapping extraction logic
            actual_val = run_item['output']
            try:
                expected_val = ast.literal_eval(str(tc['expected_output']))
            except Exception:
                expected_val = str(tc['expected_output'])

            if deep_compare_structures(actual_val, expected_val):
                passed_count += 1

        return ("PASSED" if passed_count == total_count else "FAILED"), passed_count, total_count, execution_time, ""
    
    except Exception as eval_fault:
        logger.error(f"Critical evaluator exception tracking stack trace: {traceback.format_exc()}")
        return "SYSTEM_FAULT", 0, total_count, 0.0, "An internal runtime exception disrupted candidate code validation workflows."
    finally:
        if temp_file_path and os.path.exists(temp_file_path):
            try:
                os.remove(temp_file_path)
            except OSError:
                pass

# ====================================================================
# ENDPOINT: CREATE A NEW CODING QUESTION (TOPICLESS CORE)
# ====================================================================
@questions_coding_bp.route("/questions/coding", methods=["POST"])
def create_coding_question():
    data = request.get_json() or {}
    question_text = data.get("question_text", "").strip()
    difficulty_level = data.get("difficulty_level", "Easy").strip()
    explanation = data.get("explanation", "").strip()
    points = data.get("points", 5)
    
    problem_title = data.get("problem_title", "Coding Problem")
    starter_code = data.get("starter_code", "def solution():\n    pass")
    expected_func = data.get("expected_func", "")
    time_limit_sec = data.get("time_limit_sec", 5)
    test_cases = data.get("test_cases", [])

    if not question_text or not expected_func:
        return jsonify({"success": False, "error": "Missing mandatory parameters."}), 400

    try:
        existing_topic = db.session.execute(text("SELECT topic_name FROM topics WHERE topic_name = 'CODING' LIMIT 1")).fetchone()
        if not existing_topic:
            db.session.execute(text("INSERT INTO topics (topic_name) VALUES ('CODING')"))
            db.session.flush()

        db.session.execute(
            text("INSERT INTO questions (topic_name, question_text, question_type, difficulty_level, explanation, points) VALUES ('CODING', :text, 'CODING', :diff, :exp, :pts)"),
            {"text": question_text, "diff": difficulty_level, "exp": explanation, "pts": float(points)}
        )
        db.session.flush()
        new_id = db.session.execute(text("SELECT LAST_INSERT_ID()")).scalar()

        db.session.execute(
            text("INSERT INTO question_coding_metadata (question_id, problem_title, starter_code, expected_func, time_limit_sec) VALUES (:qid, :title, :start, :func, :tl)"),
            {"qid": new_id, "title": problem_title, "start": starter_code, "func": expected_func, "tl": int(time_limit_sec)}
        )
        
        for tc in test_cases:
            db.session.execute(
                text("INSERT INTO coding_test_cases (question_id, input_data, expected_output) VALUES (:qid, :inp, :exp)"),
                {"qid": new_id, "inp": str(tc.get("input_data")), "exp": str(tc.get("expected_output"))}
            )
        
        db.session.commit()
        return jsonify({"success": True, "message": "Coding question successfully created!"}), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": str(e)}), 500
    
# ====================================================================
# ENDPOINT: EVALUATE CANDIDATE SOLUTION SUBMISSION (NO NEGATIVE MARKS)
# ====================================================================
@questions_coding_bp.route("/questions/evaluate-coding", methods=["POST"])
def evaluate_coding_submission():
    data = request.get_json() or {}
    candidate_id = data.get("candidate_id")
    incoming_exam_id = data.get("exam_id")
    question_id = data.get("question_id")
    submitted_code = data.get("submitted_code", "")

    if not candidate_id or not question_id or not incoming_exam_id:
        return jsonify({"success": False, "error": "Missing mandatory validation tokens."}), 400

    try:
        # 🚀 FIXED: Resolve true exam_id from schedules if frontend provides schedule_id context
        real_exam_query = """
            SELECT exam_id FROM exam_schedules WHERE schedule_id = :eid
            UNION
            SELECT exam_id FROM exams WHERE exam_id = :eid
            LIMIT 1
        """
        exam_row = db.session.execute(text(real_exam_query), {"eid": incoming_exam_id}).fetchone()
        exam_id = exam_row[0] if exam_row else incoming_exam_id

        meta = db.session.execute(
            text("SELECT expected_func, time_limit_sec FROM question_coding_metadata WHERE question_id = :qid"),
            {"qid": question_id}
        ).fetchone()
        
        q_pts = db.session.execute(text("SELECT points FROM questions WHERE question_id = :qid"), {"qid": question_id}).scalar()

        if not meta:
            return jsonify({"success": False, "error": "Question metadata map missing."}), 404

        expected_func, time_limit = meta[0], meta[1]
        tc_rows = db.session.execute(text("SELECT input_data, expected_output FROM coding_test_cases WHERE question_id = :qid"), {"qid": question_id}).fetchall()
        test_cases = [{"input_data": r[0], "expected_output": r[1]} for r in tc_rows]

        status, passed, total, exec_time, compile_err = execute_sandbox_code(submitted_code, expected_func, test_cases, time_limit)

        score_earned = float(q_pts) if status == "PASSED" else 0.0
        if status == "FAILED" and total > 0:
            score_earned = round((passed / total) * float(q_pts), 2)

        if score_earned < 0.0:
            score_earned = 0.0

        db.session.execute(
            text("""
                INSERT INTO student_coding_submissions (candidate_id, exam_id, question_id, submitted_code, execution_status, tests_passed, total_tests, score_obtained, execution_time_sec)
                VALUES (:cid, :eid, :qid, :code, :stat, :p, :t, :score, :etime)
            """),
            {"cid": candidate_id, "eid": exam_id, "qid": question_id, "code": submitted_code, "stat": status, "p": passed, "t": total, "score": score_earned, "etime": exec_time}
        )
        db.session.commit()

        return jsonify({
            "success": True, "status": status, "tests_passed": passed, "total_tests": total,
            "score_obtained": score_earned, "execution_time": exec_time, "error_message": compile_err
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": str(e)}), 500
    
# ====================================================================
# ENDPOINT: FETCH CANDIDATE CODING SUBMISSION FOR POST-EXAM REVIEW
# ====================================================================
@questions_coding_bp.route("/exams/review-coding/<int:attempt_id>/<int:question_id>", methods=["GET"])
def get_coding_submission_review(attempt_id, question_id):
    try:
        submission = db.session.execute(
            text("""
                SELECT s.submitted_code, s.execution_status, s.tests_passed, s.total_tests, 
                       s.score_obtained, s.execution_time_sec, m.problem_title, q.question_text
                FROM student_coding_submissions s
                JOIN question_coding_metadata m ON s.question_id = m.question_id
                JOIN questions q ON s.question_id = q.question_id
                WHERE s.exam_id = (SELECT exam_id FROM exam_attempts WHERE attempt_id = :aid LIMIT 1)
                  AND s.question_id = :qid
                ORDER BY s.submission_id DESC LIMIT 1
            """),
            {"aid": attempt_id, "qid": question_id}
        ).fetchone()

        if not submission:
            return jsonify({"success": False, "message": "No code submission found for this question node."}), 404

        return jsonify({
            "success": True,
            "data": {
                "submitted_code": submission[0],
                "execution_status": submission[1],
                "tests_passed": submission[2],
                "total_tests": submission[3],
                "score_obtained": float(submission[4]),
                "execution_time": float(submission[5]),
                "problem_title": submission[6],
                "problem_description": submission[7]
            }
        }), 200
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500
    
# ====================================================================
# ENDPOINT: FETCH ALL CODING QUESTIONS WITH METADATA & TEST CASES
# ====================================================================
@questions_coding_bp.route("/questions/coding", methods=["GET"])
def get_all_coding_questions():
    """
    Fetches all master records from the questions table that match the 'CODING' type,
    attaching their corresponding structural sandbox metadata and hidden test arrays.
    """
    try:
        # 1. Fetch all root questions that have the CODING type assignment
        main_query = """
            SELECT question_id, topic_name, question_text, question_type, 
                   difficulty_level, explanation, points
            FROM questions
            WHERE question_type = 'CODING'
            ORDER BY question_id DESC
        """
        res = db.session.execute(text(main_query))
        
        # Safe raw mapping extraction array loop fallback
        rows_list = []
        try:
            mappings = res.mappings().fetchall()
            for m in mappings:
                rows_list.append(dict(m))
        except Exception:
            keys = res.keys()
            for row in res.fetchall():
                rows_list.append(dict(zip(keys, row)))

        compiled_coding_questions = []

        for q_dict in rows_list:
            qid = q_dict["question_id"]
            
            # Match frontend field mapping compatibility property keys
            q_dict["category_id"] = q_dict["topic_name"]
            q_dict["points"] = int(float(q_dict["points"] or 1.0))
            q_dict["options"] = []  
            
            # 2. Fetch the structural configuration details from question_coding_metadata
            meta_query = """
                SELECT problem_title, starter_code, expected_func, time_limit_sec
                FROM question_coding_metadata
                WHERE question_id = :qid
                LIMIT 1
            """
            meta_res = db.session.execute(text(meta_query), {"qid": qid}).fetchone()
            
            if meta_res:
                db_starter_code = meta_res[1]
                func_name = meta_res[2].strip() if meta_res[2] else "solution"
                
                # If it's missing or using the generic solution fallback template, hardcode the entrypoint function
                if not db_starter_code or db_starter_code.strip() == "def solution():\n    pass":
                    final_starter_code = f"def {func_name}():\n    # Write your code here\n    pass"
                else:
                    final_starter_code = db_starter_code

                q_dict["coding_metadata"] = {
                    "problem_title": meta_res[0],
                    "starter_code": final_starter_code,
                    "expected_func": func_name,
                    "time_limit_sec": int(meta_res[3])
                }
            else:
                q_dict["coding_metadata"] = {
                    "problem_title": "Coding Problem",
                    "starter_code": "def solution():\n    # Write your code here\n    pass",
                    "expected_func": "solution",
                    "time_limit_sec": 5
                }

            # 3. Fetch linked hidden test criteria parameters using your table schema
            tc_query = """
                SELECT test_case_id, input_data, expected_output, is_hidden
                FROM coding_test_cases
                WHERE question_id = :qid
                ORDER BY test_case_id ASC
            """
            tc_res = db.session.execute(text(tc_query), {"qid": qid})
            
            tc_rows = []
            try:
                tc_mappings = tc_res.mappings().fetchall()
                for tcm in tc_mappings:
                    tc_rows.append(dict(tcm))
            except Exception:
                tc_keys = tc_res.keys()
                for tc_row in tc_res.fetchall():
                    tc_rows.append(dict(zip(tc_keys, tc_row)))

            # Populate target items array securely
            q_dict["coding_test_cases"] = [
                {
                    "test_case_id": tc["test_case_id"],
                    "input_data": tc["input_data"],
                    "expected_output": tc["expected_output"],
                    "is_hidden": int(tc["is_hidden"] or 0)
                }
                for tc in tc_rows
            ]
            
            # Fallback alias parameter for alternative frontend component hooks
            q_dict["test_cases"] = q_dict["coding_test_cases"]

            compiled_coding_questions.append(q_dict)

        return jsonify({
            "success": True,
            "message": "Coding question metadata sheets parsed successfully.",
            "data": compiled_coding_questions
        }), 200

    except Exception as e:
        logger.error(f"Failed to compile coding metadata sheets: {str(e)}")
        return jsonify({"success": False, "error": "Internal database read fault encountered"}), 500