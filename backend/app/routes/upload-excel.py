from io import BytesIO
from flask import Blueprint, jsonify, request
from openpyxl import load_workbook
from models import get_db_connection
from questions import normalize_question_type,get_cell,row,col_idx

questions_bp = Blueprint("questions_excel", __name__)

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
q_type = normalize_question_type(get_cell(row, col_idx["question_type"]))


def parse_bool(value):
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return value == 1
    return str(value or "").strip().lower() in {"true", "1", "yes", "y"}


def get_cell(row, idx):
    return row[idx] if idx < len(row) else None


@questions_bp.route("/api/questions/upload-excel", methods=["POST"])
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
        q_type = str(get_cell(row, col_idx["question_type"]) or "MCQ").strip().upper()
        difficulty = str(get_cell(row, col_idx["difficulty"]) or "MEDIUM").strip().upper()
        explanation = str(get_cell(row, col_idx["explanation"]) or "").strip()
        topic_name = str(get_cell(row, col_idx["topic_name"]) or "").strip()
        option_text = str(get_cell(row, col_idx["option_text"]) or "").strip()
        is_correct = parse_bool(get_cell(row, col_idx["is_correct"]))

        if not q_text:
            errors.append(f"Row {row_num}: question_text is empty.")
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
                "question_text": q_text,
                "question_type": q_type,
                "difficulty": difficulty,
                "points": points,
                "explanation": explanation,
                "topic_name": topic_name,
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

    connection = None
    cursor = None
    inserted_questions = 0
    inserted_options = 0

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        for item in grouped_questions.values():
            cursor.execute(
                """
                INSERT INTO questions
                    (question_text, question_type, difficulty, points, explanation, topic_name)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (
                    item["question_text"],
                    item["question_type"],
                    item["difficulty"],
                    item["points"],
                    item["explanation"],
                    item["topic_name"],
                ),
            )
            question_id = cursor.lastrowid
            inserted_questions += 1

            for opt in item["options"]:
                cursor.execute(
                    """
                    INSERT INTO question_options (question_id, option_text, is_correct)
                    VALUES (%s, %s, %s)
                    """,
                    (question_id, opt["option_text"], int(opt["is_correct"])),
                )
                inserted_options += 1

        connection.commit()
    except Exception as exc:
        if connection is not None:
            connection.rollback()
        return jsonify({"error": f"Database insert failed: {exc}"}), 500
    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None:
            connection.close()

    return jsonify(
        {
            "success": True,
            "questions_inserted": inserted_questions,
            "options_inserted": inserted_options,
        }
    ), 201
    try:
        for item in grouped_questions.values():
            db.session.execute(
                text("INSERT IGNORE INTO topics (topic_name) VALUES (:topic_name)"),
                {"topic_name": item["topic_name"]},
            )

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
                        INSERT INTO question_options (question_id, option_text, is_correct)
                        VALUES (:question_id, :option_text, :is_correct)
                        """
                    ),
                    {
                        "question_id": question_id,
                        "option_text": opt["option_text"],
                        "is_correct": int(opt["is_correct"]),
                    },
                )
                inserted_options += 1

        db.session.commit()
    except Exception as exc:
        db.session.rollback()
        return jsonify({"error": f"Database insert failed: {exc}"}), 500
