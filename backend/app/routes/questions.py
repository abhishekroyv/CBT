from io import BytesIO
from flask import Blueprint, jsonify, request
from openpyxl import load_workbook
from sqlalchemy import text
from models import db

questions_bp = Blueprint("questions", __name__)

REQUIRED_COLUMNS = {
    "question_text",
    "question_type",
    "difficulty",
    "points",
    "explanation",
    "topic_name",
    "option_text",
    "is_correct",
}

QUESTION_TYPE_MAP = {
    "MCQ": "MCQ",
    "MULTIPLE CHOICE": "MCQ",
    "SINGLE CHOICE": "MCQ",
    "MSQ": "MSQ",
    "MULTI SELECT": "MSQ",
    "MULTIPLE SELECT": "MSQ",
    "FITB": "FITB",
    "FILL IN THE BLANK": "FITB",
    "FILL IN THE BLANKS": "FITB",
    "CODING": "CODING",
    "CODING QUESTION": "CODING",
    "CODE": "CODING",
}

DIFFICULTY_MAP = {
    "EASY": "Easy",
    "MEDIUM": "Medium",
    "HARD": "Hard",
}


def parse_bool(value):
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return value == 1
    return str(value or "").strip().lower() in {"true", "1", "yes", "y"}


def get_cell(row, idx):
    return row[idx] if idx < len(row) else None


def normalize_question_type(raw_value):
    cleaned = " ".join(str(raw_value or "MCQ").strip().upper().split())
    if cleaned not in QUESTION_TYPE_MAP:
        raise ValueError(
            f"Unsupported question_type '{raw_value}'. Allowed: MCQ, MSQ, FITB, CODING"
        )
    return QUESTION_TYPE_MAP[cleaned]


def normalize_difficulty(raw_value):
    cleaned = " ".join(str(raw_value or "Medium").strip().upper().split())
    if cleaned not in DIFFICULTY_MAP:
        raise ValueError(
            f"Unsupported difficulty '{raw_value}'. Allowed: Easy, Medium, Hard"
        )
    return DIFFICULTY_MAP[cleaned]


@questions_bp.route("/questions", methods=["GET"])
def list_questions():
    try:
        questions = [
            dict(row)
            for row in db.session.execute(
                text(
                    """
                    SELECT
                        question_id,
                        question_id AS id,
                        topic_name,
                        question_text,
                        question_type,
                        difficulty_level,
                        points,
                        explanation,
                        created_at
                    FROM questions
                    ORDER BY question_id DESC
                    """
                )
            ).mappings()
        ]

        options_by_question = {}
        for row in db.session.execute(
            text("SELECT * FROM question_options ORDER BY option_id ASC")
        ).mappings():
            opt = dict(row)
            opt["is_correct"] = bool(opt["is_correct"])
            options_by_question.setdefault(opt["question_id"], []).append(opt)

        for q in questions:
            q["options"] = options_by_question.get(q["question_id"], [])

        return jsonify(questions), 200
    except Exception as exc:
        return jsonify({"error": f"Failed to fetch questions: {exc}"}), 500
    
@questions_bp.route("/questions", methods=["POST"], strict_slashes=False)
def create_question():
    data = request.get_json(silent=True) or {}

    question_text = str(data.get("question_text") or "").strip()
    topic_name = str(data.get("topic_name") or "").strip()
    explanation = str(data.get("explanation") or "").strip() or None
    raw_points = data.get("points", 1)

    if not question_text:
        return jsonify({"error": "question_text is required."}), 400
    if not topic_name:
        return jsonify({"error": "topic_name is required."}), 400

    try:
        question_type = normalize_question_type(data.get("question_type"))
        difficulty_level = normalize_difficulty(
            data.get("difficulty_level") or data.get("difficulty")
        )
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    try:
        points = float(
            1 if raw_points is None or str(raw_points).strip() == "" else raw_points
        )
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid points value."}), 400

    try:
        topic_exists = db.session.execute(
            text("SELECT 1 FROM topics WHERE topic_name = :topic_name LIMIT 1"),
            {"topic_name": topic_name},
        ).first()
        if not topic_exists:
            db.session.execute(
                text("INSERT INTO topics (topic_name) VALUES (:topic_name)"),
                {"topic_name": topic_name},
            )
            db.session.flush()

        result = db.session.execute(
            text(
                """
                INSERT INTO questions
                    (topic_name, question_text, question_type, difficulty_level, points, explanation)
                VALUES
                    (:topic_name, :question_text, :question_type, :difficulty_level, :points, :explanation)
                """
            ),
            {
                "topic_name": topic_name,
                "question_text": question_text,
                "question_type": question_type,
                "difficulty_level": difficulty_level,
                "points": points,
                "explanation": explanation,
            },
        )
        question_id = result.lastrowid

        if question_type == "FITB":
            fitb_answer = str(data.get("fitb_answer") or "").strip()
            if fitb_answer:
                db.session.execute(
                    text(
                        """
                        INSERT INTO question_options
                            (question_id, option_text, is_correct, option_score)
                        VALUES
                            (:question_id, :option_text, 1, :option_score)
                        """
                    ),
                    {
                        "question_id": question_id,
                        "option_text": fitb_answer,
                        "option_score": points,
                    },
                )
        elif isinstance(data.get("options"), list):
            for opt in data["options"]:
                opt_text = str((opt or {}).get("option_text") or "").strip()
                if not opt_text:
                    continue
                is_correct = parse_bool((opt or {}).get("is_correct"))
                opt_score = (opt or {}).get("option_score")
                if opt_score is None or str(opt_score).strip() == "":
                    opt_score = points if is_correct else 0
                db.session.execute(
                    text(
                        """
                        INSERT INTO question_options
                            (question_id, option_text, is_correct, option_score)
                        VALUES
                            (:question_id, :option_text, :is_correct, :option_score)
                        """
                    ),
                    {
                        "question_id": question_id,
                        "option_text": opt_text,
                        "is_correct": int(is_correct),
                        "option_score": float(opt_score),
                    },
                )

        db.session.commit()
        return jsonify({"success": True, "question_id": question_id, "id": question_id}), 201
    except Exception as exc:
        db.session.rollback()
        return jsonify({"error": f"Failed to create question: {exc}"}), 500



@questions_bp.route("/questions/<int:question_id>", methods=["DELETE"])
def delete_question(question_id):
    try:
        db.session.execute(
            text("DELETE FROM question_options WHERE question_id = :question_id"),
            {"question_id": question_id},
        )
        result = db.session.execute(
            text("DELETE FROM questions WHERE question_id = :question_id"),
            {"question_id": question_id},
        )
        if result.rowcount == 0:
            db.session.rollback()
            return jsonify({"error": f"Question {question_id} not found."}), 404

        db.session.commit()
        return jsonify({"success": True, "deleted_question_id": question_id}), 200
    except Exception as exc:
        db.session.rollback()
        return jsonify({"error": f"Failed to delete question: {exc}"}), 500
    
@questions_bp.route("/questions/<int:question_id>", methods=["PUT", "PATCH"])
def update_question(question_id):
    data = request.get_json(silent=True) or {}

    question_text = str(data.get("question_text") or "").strip()
    topic_name = str(data.get("topic_name") or "").strip()
    explanation = str(data.get("explanation") or "").strip() or None
    raw_points = data.get("points", 1)

    if not question_text:
        return jsonify({"error": "question_text is required."}), 400
    if not topic_name:
        return jsonify({"error": "topic_name is required."}), 400

    try:
        question_type = normalize_question_type(data.get("question_type"))
        difficulty_level = normalize_difficulty(
            data.get("difficulty_level") or data.get("difficulty")
        )
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    try:
        points = float(
            1 if raw_points is None or str(raw_points).strip() == "" else raw_points
        )
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid points value."}), 400

    try:
        exists = db.session.execute(
            text("SELECT 1 FROM questions WHERE question_id = :question_id LIMIT 1"),
            {"question_id": question_id},
        ).first()
        if not exists:
            return jsonify({"error": f"Question {question_id} not found."}), 404

        topic_exists = db.session.execute(
            text("SELECT 1 FROM topics WHERE topic_name = :topic_name LIMIT 1"),
            {"topic_name": topic_name},
        ).first()
        if not topic_exists:
            db.session.execute(
                text("INSERT INTO topics (topic_name) VALUES (:topic_name)"),
                {"topic_name": topic_name},
            )
            db.session.flush()

        db.session.execute(
            text(
                """
                UPDATE questions
                SET topic_name = :topic_name,
                    question_text = :question_text,
                    question_type = :question_type,
                    difficulty_level = :difficulty_level,
                    points = :points,
                    explanation = :explanation
                WHERE question_id = :question_id
                """
            ),
            {
                "question_id": question_id,
                "topic_name": topic_name,
                "question_text": question_text,
                "question_type": question_type,
                "difficulty_level": difficulty_level,
                "points": points,
                "explanation": explanation,
            },
        )

        if "options" in data and isinstance(data["options"], list):
            db.session.execute(
                text("DELETE FROM question_options WHERE question_id = :question_id"),
                {"question_id": question_id},
            )
            for opt in data["options"]:
                opt_text = str((opt or {}).get("option_text") or "").strip()
                if not opt_text:
                    continue
                is_correct = parse_bool((opt or {}).get("is_correct"))
                opt_score = (opt or {}).get("option_score")
                if opt_score is None or str(opt_score).strip() == "":
                    opt_score = points if is_correct else 0
                db.session.execute(
                    text(
                        """
                        INSERT INTO question_options
                            (question_id, option_text, is_correct, option_score)
                        VALUES
                            (:question_id, :option_text, :is_correct, :option_score)
                        """
                    ),
                    {
                        "question_id": question_id,
                        "option_text": opt_text,
                        "is_correct": int(is_correct),
                        "option_score": float(opt_score),
                    },
                )

        db.session.commit()
        return jsonify({"success": True, "question_id": question_id}), 200
    except Exception as exc:
        db.session.rollback()
        return jsonify({"error": f"Failed to update question: {exc}"}), 500



@questions_bp.route("/questions/upload-excel", methods=["POST"])
def upload_questions_excel():
    file = request.files.get("file")
    if not file or not file.filename:
        return jsonify({"error": "No file uploaded."}), 400

    if not file.filename.lower().endswith(".xlsx"):
        return jsonify({"error": "Only .xlsx Excel files are supported."}), 400

    workbook = None
    try:
        workbook = load_workbook(filename=BytesIO(file.read()), read_only=True, data_only=True)
        sheet = workbook.active
        rows = list(sheet.iter_rows(values_only=True))
    except Exception as exc:
        return jsonify({"error": f"Could not read Excel file: {exc}"}), 400
    finally:
        if workbook is not None:
            workbook.close()

    if len(rows) < 2:
        return jsonify({"error": "Excel sheet has no data rows."}), 400

    headers = [str(h or "").strip().lower() for h in rows[0]]
    missing = REQUIRED_COLUMNS - set(headers)
    if missing:
        return jsonify({"error": f"Missing required columns: {sorted(missing)}"}), 400

    col_idx = {name: headers.index(name) for name in REQUIRED_COLUMNS}
    grouped_questions = {}
    errors = []

    for row_num, row in enumerate(rows[1:], start=2):
        if not row or all(cell is None or str(cell).strip() == "" for cell in row):
            continue

        q_text = str(get_cell(row, col_idx["question_text"]) or "").strip()
        topic_name = str(get_cell(row, col_idx["topic_name"]) or "").strip()
        explanation = str(get_cell(row, col_idx["explanation"]) or "").strip() or None
        option_text = str(get_cell(row, col_idx["option_text"]) or "").strip()
        is_correct = parse_bool(get_cell(row, col_idx["is_correct"]))

        if not q_text:
            errors.append(f"Row {row_num}: question_text is empty.")
            continue
        if not topic_name:
            errors.append(f"Row {row_num}: topic_name is empty.")
            continue

        try:
            q_type = normalize_question_type(get_cell(row, col_idx["question_type"]))
            difficulty_level = normalize_difficulty(get_cell(row, col_idx["difficulty"]))
        except ValueError as exc:
            errors.append(f"Row {row_num}: {exc}")
            continue

        raw_points = get_cell(row, col_idx["points"])
        try:
            points = float(1 if raw_points is None or str(raw_points).strip() == "" else raw_points)
        except (TypeError, ValueError):
            errors.append(f"Row {row_num}: invalid points value.")
            continue

        key = (q_text, q_type, topic_name)
        if key not in grouped_questions:
            grouped_questions[key] = {
                "topic_name": topic_name,
                "question_text": q_text,
                "question_type": q_type,
                "difficulty_level": difficulty_level,
                "points": points,
                "explanation": explanation,
                "options": [],
            }

        if option_text:
            grouped_questions[key]["options"].append(
                {"option_text": option_text, "is_correct": is_correct}
            )

    if errors:
        return jsonify({"error": "Validation failed.", "details": errors}), 400

    if not grouped_questions:
        return jsonify({"error": "No valid question rows found."}), 400

    inserted_questions = 0
    inserted_options = 0

    try:
        for item in grouped_questions.values():
            topic_exists = db.session.execute(
                text("SELECT 1 FROM topics WHERE topic_name = :topic_name LIMIT 1"),
                {"topic_name": item["topic_name"]},
            ).first()
            if not topic_exists:
                db.session.execute(
                    text("INSERT INTO topics (topic_name) VALUES (:topic_name)"),
                    {"topic_name": item["topic_name"]},
                )
                db.session.flush()

            result = db.session.execute(
                text(
                    """
                    INSERT INTO questions
                        (topic_name, question_text, question_type, difficulty_level, points, explanation)
                    VALUES
                        (:topic_name, :question_text, :question_type, :difficulty_level, :points, :explanation)
                    """
                ),
                {
                    "topic_name": item["topic_name"],
                    "question_text": item["question_text"],
                    "question_type": item["question_type"],
                    "difficulty_level": item["difficulty_level"],
                    "points": item["points"],
                    "explanation": item["explanation"],
                },
            )
            question_id = result.lastrowid
            inserted_questions += 1

            for opt in item["options"]:
                db.session.execute(
                    text(
                        """
                        INSERT INTO question_options
                            (question_id, option_text, is_correct, option_score)
                        VALUES
                            (:question_id, :option_text, :is_correct, :option_score)
                        """
                    ),
                    {
                        "question_id": question_id,
                        "option_text": opt["option_text"],
                        "is_correct": int(opt["is_correct"]),
                        "option_score": item["points"] if opt["is_correct"] else 0,
                    },
                )
                inserted_options += 1

        db.session.commit()
    except Exception as exc:
        db.session.rollback()
        return jsonify({"error": f"Database insert failed: {exc}"}), 500

    return jsonify(
        {
            "success": True,
            "questions_inserted": inserted_questions,
            "options_inserted": inserted_options,
        }
    ), 201
