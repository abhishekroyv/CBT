import logging
import traceback
from flask import Blueprint, request, jsonify
from sqlalchemy import text
from models import db

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] in %(module)s: %(message)s")
logger = logging.getLogger("job_roles_logger")

job_roles_bp = Blueprint('job_roles_bp', __name__)

# ====================================================================
# 1. UNIFIED JOB ROLE UTILITY MANAGER (Fixes 405 Method Collision)
# ====================================================================
@job_roles_bp.route('/job-roles', methods=['GET', 'POST'])
def handle_job_roles_base_router():
    if request.method == 'POST':
        data = request.get_json() or {}
        role_name = data.get("role_name", "").strip()
        
        if not role_name:
            return jsonify({"success": False, "error": "Template role profile names cannot be left blank."}), 400
            
        try:
            existing = db.session.execute(
                text("SELECT role_id FROM job_roles WHERE LOWER(TRIM(role_name)) = LOWER(:n)"), 
                {"n": role_name}
            ).fetchone()
            if existing:
                return jsonify({"success": False, "error": "A job role configuration template under this designation already exists."}), 400
                
            db.session.execute(text("INSERT INTO job_roles (role_name) VALUES (:name)"), {"name": role_name})
            db.session.commit()
            new_id = db.session.execute(text("SELECT LAST_INSERT_ID()")).scalar()
            
            return jsonify({
                "success": True,
                "message": f"Job Role profile '{role_name}' successfully added!",
                "role_id": new_id
            }), 201
        except Exception as e:
            db.session.rollback()
            return jsonify({"success": False, "error": str(e)}), 500
            
    try:
        query = db.session.execute(text("SELECT role_id, role_name FROM job_roles ORDER BY role_name ASC")).fetchall()
        return jsonify([{"role_id": r[0], "role_name": r[1]} for r in query]), 200
    except Exception as e:
        logger.error(traceback.format_exc())
        return jsonify({"success": False, "error": str(e)}), 500


# ====================================================================
# 2. JOB ROLE BLUEPRINT FETCHER (Defensive 500 Crash Prevention)
# ====================================================================
@job_roles_bp.route('/job-roles/<int:role_id>/blueprint', methods=['GET'])
def get_job_role_blueprint_distribution_matrix(role_id):
    try:
        # Pull both topic_id and topic_name accurately
        query = db.session.execute(text("""
            SELECT jbi.topic_id, jbi.easy_count, jbi.medium_count, jbi.hard_count, t.topic_name
            FROM job_role_blueprint_items jbi
            LEFT JOIN topics t ON jbi.topic_id = t.topic_id
            WHERE jbi.role_id = :role_id
        """), {"role_id": role_id}).fetchall()
        
        blueprint_map = {}
        for row in query:
            topic_id_val = row[0]
            easy_cnt = int(row[1] or 0)
            medium_cnt = int(row[2] or 0)
            hard_cnt = int(row[3] or 0)
            
            # Defensive string normalization guard
            topic_name_val = ""
            if row[4]:
                topic_name_val = str(row[4]).upper().strip()

            # 🚀 THE CRITICAL JSONIFY FIX: Stringify all keys (e.g., "1", "2", "CODING")
            # This prevents Flask's JSON key-sorting algorithm from crashing with a mixed-type TypeError.
            if topic_id_val is None or topic_id_val == 0 or topic_name_val == 'CODING':
                key = "CODING"
            else:
                try:
                    key = str(int(topic_id_val)) # Explicitly ensure standard IDs are stringified numeric keys
                except (ValueError, TypeError):
                    key = "CODING"

            blueprint_map[key] = {
                "easy": easy_cnt,
                "medium": medium_cnt,
                "hard": hard_cnt
            }
            
        return jsonify(blueprint_map), 200
    except Exception as e:
        return jsonify({"success": False, "error": f"Internal Blueprint Matrix Processing Fault: {str(e)}"}), 500


# ====================================================================
# 3. SAVE BLUEPRINT PRESETS (Foreign Key Constraints Safeguard)
# ====================================================================
@job_roles_bp.route('/job-roles/save-blueprint', methods=['POST'])
def update_preset_job_role_blueprint():
    data = request.get_json() or {}
    role_id = data.get("role_id")
    blueprints = data.get("blueprints", [])
    coding_blueprints = data.get("coding_blueprints")

    if not role_id:
        return jsonify({"success": False, "error": "Role reference context target missing."}), 400

    try:
        # Resolve or safely generate a proper system 'Coding' topic row
        coding_topic = db.session.execute(text(
            "SELECT topic_id FROM topics WHERE UPPER(TRIM(topic_name)) = 'CODING' LIMIT 1"
        )).fetchone()
        
        if coding_topic:
            coding_topic_id = coding_topic[0]
        else:
            db.session.execute(text("INSERT INTO topics (topic_name) VALUES ('Coding')"))
            db.session.flush()
            coding_topic_id = db.session.execute(text("SELECT LAST_INSERT_ID()")).scalar()

        # 1. Process standard blueprints array loop
        for bp in blueprints:
            raw_tid = bp.get("topic_id")
            easy = int(bp.get("easy", 0))
            medium = int(bp.get("medium", 0))
            hard = int(bp.get("hard", 0))

            str_tid = str(raw_tid).upper().strip() if raw_tid else ""

            if str_tid in ["CODING", "0", "NONE", "NULL", ""]:
                topic_id = coding_topic_id
            else:
                try:
                    topic_id = int(raw_tid)
                except (ValueError, TypeError):
                    topic_id = coding_topic_id

            existing = db.session.execute(text("""
                SELECT id FROM job_role_blueprint_items 
                WHERE role_id = :rid AND topic_id = :tid
            """), {"rid": role_id, "tid": topic_id}).fetchone()

            if existing:
                db.session.execute(text("""
                    UPDATE job_role_blueprint_items 
                    SET easy_count = :e, medium_count = :m, hard_count = :h 
                    WHERE id = :rbid
                """), {"e": easy, "m": medium, "h": hard, "rbid": existing[0]})
            else:
                db.session.execute(text("""
                    INSERT INTO job_role_blueprint_items (role_id, topic_id, easy_count, medium_count, hard_count)
                    VALUES (:rid, :tid, :e, :m, :h)
                """), {"rid": role_id, "tid": topic_id, "e": easy, "m": medium, "h": hard})
        
        # 2. Process standalone coding_blueprints layer payload
        if isinstance(coding_blueprints, dict):
            c_easy = int(coding_blueprints.get("easy", 0))
            c_medium = int(coding_blueprints.get("medium", 0))
            c_hard = int(coding_blueprints.get("hard", 0))

            existing_coding = db.session.execute(text("""
                SELECT id FROM job_role_blueprint_items 
                WHERE role_id = :rid AND topic_id = :tid
            """), {"rid": role_id, "tid": coding_topic_id}).fetchone()

            if existing_coding:
                db.session.execute(text("""
                    UPDATE job_role_blueprint_items 
                    SET easy_count = :e, medium_count = :m, hard_count = :h 
                    WHERE id = :rbid
                """), {"e": c_easy, "m": c_medium, "h": c_hard, "rbid": existing_coding[0]})
            else:
                db.session.execute(text("""
                    INSERT INTO job_role_blueprint_items (role_id, topic_id, easy_count, medium_count, hard_count)
                    VALUES (:rid, :tid, :e, :m, :h)
                """), {"rid": role_id, "tid": coding_topic_id, "e": c_easy, "m": c_medium, "h": c_hard})

        db.session.commit()
        return jsonify({"success": True, "message": "Preset blueprint rules configuration saved."}), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": str(e)}), 500