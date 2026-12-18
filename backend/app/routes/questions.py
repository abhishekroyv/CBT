import logging
import traceback
from flask import Blueprint, request, jsonify
from sqlalchemy import text
from models import db

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] in %(module)s: %(message)s",
)
logger = logging.getLogger("questions_dev_logger")

def log_error(exception):
    logger.error("QUESTIONS ENGINE TRANSACTION CRASH ENCOUNTERED")
    logger.error(f"Exception Message: {str(exception)}")
    logger.error("▼ --- FULL DEBUG TRACEBACK STACK BELOW --- ▼")
    logger.error(traceback.format_exc())
    logger.error("▲ --- END OF TRACEBACK STACK --- ▲")

questions_bp = Blueprint('questions_bp', __name__)

# ====================================================================
# 1. FETCH ALL QUESTIONS (WITH WORKING STRUCTURAL SCHEMA LOOKUPS)
# ====================================================================
@questions_bp.route("/questions", methods=["GET"])
def get_all_questions():
    # FIXED: Read from topic_name string parameter instead of category_id to align with SQL schema
    topic_name = request.args.get("topic_name", "").strip()
    difficulty = request.args.get("difficulty", "").strip()
    
    try:
        query_conditions = []
        params = {}

        if topic_name:
            query_conditions.append("topic_name = :topic_name")
            params["topic_name"] = topic_name
        if difficulty:
            query_conditions.append("difficulty_level = :difficulty")
            params["difficulty"] = difficulty

        where_clause = f"WHERE { ' AND '.join(query_conditions) }" if query_conditions else ""
        
        # FIXED: Selected topic_name instead of category_id to mirror the live DB schema
        main_query = f"""
            SELECT question_id, topic_name, question_text, question_type, 
                   difficulty_level, explanation, points
            FROM questions
            {where_clause}
            ORDER BY question_id DESC
        """
        
        res = db.session.execute(text(main_query), params)
        
        rows_list = []
        try:
            mappings = res.mappings().fetchall()
            for m in mappings:
                rows_list.append(dict(m))
        except Exception:
            keys = res.keys()
            for row in res.fetchall():
                rows_list.append(dict(zip(keys, row)))
        
        compiled_questions = []
        for q_dict in rows_list:
            qid = q_dict["question_id"]
            
            # Map database parameter field names for frontend compatibility hooks
            q_dict["category_id"] = q_dict["topic_name"]
            
            options_query = """
                SELECT option_id, option_text, is_correct, option_score 
                FROM question_options 
                WHERE question_id = :qid
            """
            opts_res = db.session.execute(text(options_query), {"qid": qid})
            
            opts_rows = []
            try:
                opts_mappings = opts_res.mappings().fetchall()
                for om in opts_mappings:
                    opts_rows.append(dict(om))
            except Exception:
                opts_keys = opts_res.keys()
                for o_row in opts_res.fetchall():
                    opts_rows.append(dict(zip(opts_keys, o_row)))
            
            q_dict["options"] = [
                {
                    "option_id": opt["option_id"],
                    "option_text": opt["option_text"],
                    "is_correct": bool(opt["is_correct"]),
                    "option_score": float(opt["option_score"] or 0.0),
                    "option_type": "STR"
                }
                for opt in opts_rows
            ]
            
            q_dict["points"] = int(float(q_dict["points"] or 1.0))
            q_dict["fitb_answer"] = q_dict["options"][0]["option_text"] if q_dict["question_type"] == "FITB" and q_dict["options"] else ""
            
            compiled_questions.append(q_dict)

        return jsonify({
            "success": True,
            "message": "Questions loaded successfully.",
            "data": compiled_questions
        }), 200

    except Exception as e:
        log_error(e)
        return jsonify({"success": False, "error": "Failed to pull questions from database"}), 500


# ====================================================================
# 2. CREATE A NEW QUESTION (Fully Aligned to Live MySQL Metadata)
# ====================================================================
@questions_bp.route("/questions", methods=["POST"])
def create_question():
    data = request.get_json() or {}
    # Map down incoming topic selector values into topic_name strings
    topic_name = data.get("topic_name") or data.get("category_id")
    question_text = data.get("question_text", "").strip()
    question_type = data.get("question_type", "MCQ").strip().upper()
    difficulty_level = data.get("difficulty_level", "Easy").strip()
    explanation = data.get("explanation", "").strip()
    points = data.get("points", 1)
    options_data = data.get("options", [])
    fitb_answer = data.get("fitb_answer", "").strip()

    if not topic_name or not question_text:
        return jsonify({"success": False, "error": "Missing mandatory Topic name or Question text."}), 400

    try:
        # Ensure topic_name is a clean string
        topic_str = str(topic_name).strip()

        # FIX: Check if the topic exists in the 'topics' table first
        check_topic_query = "SELECT topic_name FROM topics WHERE topic_name = :topic LIMIT 1"
        existing_topic = db.session.execute(text(check_topic_query), {"topic": topic_str}).fetchone()

        # If it doesn't exist, seamlessly insert it first to avoid FK Constraint Failure
        if not existing_topic:
            insert_topic_query = "INSERT INTO topics (topic_name) VALUES (:topic)"
            db.session.execute(text(insert_topic_query), {"topic": topic_str})
            db.session.flush() # Sync with database memory state

        # Aligned target columns precisely to table specifications
        insert_question_query = """
            INSERT INTO questions (topic_name, question_text, question_type, difficulty_level, explanation, points)
            VALUES (:topic, :text, :q_type, :diff, :exp, :pts)
        """
        db.session.execute(
            text(insert_question_query),
            {
                "topic": topic_str,
                "text": question_text,
                "q_type": question_type,
                "diff": difficulty_level,
                "exp": explanation,
                "pts": int(points)
            }
        )
        db.session.flush()
        
        new_id_res = db.session.execute(text("SELECT LAST_INSERT_ID()")).fetchone()
        new_id = new_id_res[0] if new_id_res else None

        if question_type == 'FITB':
            insert_option_query = """
                INSERT INTO question_options (question_id, option_text, is_correct, option_score)
                VALUES (:qid, :opt_text, 1, 0.00)
            """
            db.session.execute(
                text(insert_option_query),
                {
                    "qid": new_id,
                    "opt_text": fitb_answer
                }
            )
        elif question_type in ['MCQ', 'MSQ'] and options_data:
            insert_option_query = """
                INSERT INTO question_options (question_id, option_text, is_correct, option_score)
                VALUES (:qid, :opt_text, :is_corr, :opt_score)
            """
            for opt in options_data:
                db.session.execute(
                    text(insert_option_query),
                    {
                        "qid": new_id,
                        "opt_text": opt.get("option_text", "").strip(),
                        "is_corr": 1 if bool(opt.get("is_correct", False)) else 0,
                        "opt_score": float(opt.get("option_score", 0.0) if question_type == 'MSQ' else 0.0)
                    }
                )
        
        db.session.commit()
        return jsonify({
            "success": True,
            "message": "Question successfully integrated into master bank!",
            "data": {"question_id": new_id}
        }), 201

    except Exception as e:
        db.session.rollback()
        log_error(e)
        return jsonify({"success": False, "error": f"Internal database write error during question creation: {str(e)}"}), 500

# ====================================================================
# 3. DELETE A QUESTION (With Cascade Cleanup Alignment)
# ====================================================================
@questions_bp.route("/questions/<int:question_id>", methods=["DELETE"])
def delete_question(question_id):
    try:
        existing = db.session.execute(
            text("SELECT question_id FROM questions WHERE question_id = :id LIMIT 1"),
            {"id": question_id}
        ).fetchone()

        if not existing:
            return jsonify({ "success": False, "error": "Question target not found" }), 404

        db.session.execute(text("DELETE FROM question_options WHERE question_id = :id"), { "id": question_id })
        db.session.execute(text("DELETE FROM questions WHERE question_id = :id"), { "id": question_id })
        db.session.commit()
        
        return jsonify({
            "success": True,
            "message": "Question permanently deleted from system directory."
        }), 200

    except Exception as e:
        db.session.rollback()
        log_error(e)
        return jsonify({ "success": False, "error": "Failure during drop transaction" }), 500