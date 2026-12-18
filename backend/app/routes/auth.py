import secrets
import logging
import traceback
from sqlalchemy.exc import IntegrityError
from datetime import datetime, timedelta
from werkzeug.security import generate_password_hash, check_password_hash
from flask import Blueprint, request, jsonify
from sqlalchemy import text
from models import db
from routes.utils import add_cors_headers, setup_preflight

# ====================================================================
# PHASE DEVELOPMENT ERROR LOGGING MATRIX
# ====================================================================
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] in %(module)s: %(message)s",
)
logger = logging.getLogger("auth_dev_logger")

def log_error(exception):
    logger.error(" AUTH ENTRIES TRANSACTION CRASH ENCOUNTERED")
    logger.error(f"Exception Message: {str(exception)}")
    logger.error("▼ --- FULL DEBUG TRACEBACK STACK BELOW --- ▼")
    logger.error(traceback.format_exc())
    logger.error("▲ --- END OF TRACEBACK STACK --- ▲")


auth_bp = Blueprint('auth_bp', __name__)
setup_preflight(auth_bp)

# ====================================================================
# 1. IDENTITY & DASHBOARD ROUTING ENGINE (Updated Multi-Role Flow)
# ====================================================================

@auth_bp.route("/auth/login", methods=["POST"])
def login():
    data = request.get_json() or {}
    username = data.get("username", "").strip()
    password = data.get("password", "")
    
    if not username or not password:
        return add_cors_headers(jsonify({"error": "All credential entry blocks are mandatory"})), 400
        
    try:
        query = """
            SELECT user_id, username, full_name, email, password, role 
            FROM users 
            WHERE username = :u
            LIMIT 1
        """
        res = db.session.execute(text(query), {"u": username})
        
        user_row = None
        try:
            mappings = res.mappings().fetchone()
            if mappings:
                user_row = dict(mappings)
        except Exception:
            keys = res.keys()
            row = res.fetchone()
            if row:
                user_row = dict(zip(keys, row))

        if user_row and check_password_hash(user_row["password"], password):
            user_role = str(user_row['role']).lower().strip()

            #  ROLES NORMALIZATION MATRIX
            # Maps valid structural roles. Anything that is not 'candidate' goes to the main Admin Dashboard panel.
            if user_role not in ["admin", "editor", "recruiter", "candidate"]:
                user_role = "candidate"  # Safe default fallback boundary

            return add_cors_headers(jsonify({
                "message": f"{user_role.capitalize()} authorization granted",
                "user": {
                    "id": user_row['user_id'],
                    "username": user_row['username'],
                    "full_name": user_row['full_name'],
                    "role": user_role
                }
            })), 200

        return add_cors_headers(jsonify({"error": "Invalid matching credentials found"})), 401
        
    except Exception as e:
        log_error(e)
        return add_cors_headers(jsonify({"error": "Internal database error during authentication lookup"})), 500

# ====================================================================
# 2. PUBLIC AUTO-CANDIDATE SIGNUP PATHWAY
# ====================================================================

@auth_bp.route("/auth/candidate/register", methods=["POST"])
def candidate_self_register():
    data = request.get_json() or {}
    username = data.get("username", "").strip()
    full_name = data.get("full_name", "").strip()
    email = data.get("email", "").strip()
    password = data.get("password", "").strip()
    
    if not all([username, full_name, email, password]):
        return add_cors_headers(jsonify({"error": "All parameter fields are mandatory to sign up"})), 400
        
    try:
        existing = db.session.execute(
            text("SELECT user_id FROM users WHERE username = :u OR email = :e LIMIT 1"),
            {"u": username, "e": email}
        ).fetchone()
        
        if existing:
            return add_cors_headers(jsonify({"error": "This Username or Email already exists inside the system registry"})), 400
            
        hashed_password = generate_password_hash(password, method='pbkdf2:sha256', salt_length=16)
            
        db.session.execute(
            text("""
                INSERT INTO users (username, full_name, password, email, role)
                VALUES (:user, :name, :pass, :email, 'candidate')
            """),
            {
                "user": username, 
                "name": full_name, 
                "pass": hashed_password,
                "email": email
            }
        )
        db.session.commit()
        
        return add_cors_headers(jsonify({"message": "Account created successfully! You can now log in."})), 201
        
    except Exception as e:
        db.session.rollback()
        log_error(e)
        return add_cors_headers(jsonify({"error": "Database transactional write failure during signup"})), 500


# ====================================================================
# 3. ADMINISTRATIVE CONTROL TOKEN GENERATION (Updated Role Permissions)
# ====================================================================

@auth_bp.route("/invite", methods=["POST"])
def create_invitation():
    data = request.get_json() or {}
    email = data.get("email", "").strip()
    target_role = data.get("target_role", "recruiter").lower().strip()
    creator_id = data.get("admin_id")
    
    if not email or not target_role or not creator_id:
        return add_cors_headers(jsonify({"error": "Missing mandatory invitation fields"})), 400
        
    # Check valid deployment roles bounds
    if target_role not in ["admin", "candidate", "editor", "recruiter"]:
        return add_cors_headers(jsonify({"error": f"Invalid targeted invite role: '{target_role}'"})), 400
        
    try:
        creator_meta = db.session.execute(
            text("SELECT role FROM users WHERE user_id = :cid LIMIT 1"),
            {"cid": creator_id}
        ).fetchone()
        
        if not creator_meta:
            return add_cors_headers(jsonify({"error": "Unauthorized invitation creator profile context."})), 403
            
        creator_role = str(creator_meta[0]).lower().strip()

        #  HIERARCHICAL ENFORCEMENT: Editor can ONLY invite recruiters
        if creator_role == "editor" and target_role != "recruiter":
            return add_cors_headers(jsonify({
                "error": "Access Denied: Editors are strictly restricted to issuing Recruiter access tokens."
            })), 403
            
        # Recruiter accounts cannot create tokens
        if creator_role == "recruiter":
            return add_cors_headers(jsonify({"error": "Access Denied: Recruiter profiles cannot issue invitations."})), 403

        token = secrets.token_urlsafe(32)
        expires_at = datetime.utcnow() + timedelta(hours=24)
        
        db.session.execute(
            text("""
                INSERT INTO invitations (email, target_role, token, expires_at, created_by_admin_id)
                VALUES (:email, :role, :token, :expiry, :creator)
            """),
            {"email": email, "role": target_role, "token": token, "expiry": expires_at, "creator": creator_id}
        )
        db.session.commit()
        
        invite_url = f"http://localhost:5173/knowledgecheck/login?accept-invite=true&token={token}"
        return add_cors_headers(jsonify({
            "message": "Invitation link generated successfully!",
            "invite_url": invite_url
        })), 201

    except IntegrityError as ie:
        db.session.rollback()
        log_error(ie)
        return add_cors_headers(jsonify({"error": "An active invitation has already been issued to this email address."})), 400
    except Exception as e:
        db.session.rollback()
        log_error(e)
        return add_cors_headers(jsonify({"error": "Internal database server failure."})), 500

@auth_bp.route("/auth/verify-invite", methods=["GET"])
def verify_invite_token():
    token = request.args.get("token")
    if not token:
        return add_cors_headers(jsonify({"error": "Verification token parameter missing"})), 400
    try:
        invite = db.session.execute(
            text("SELECT email, target_role, is_used, expires_at FROM invitations WHERE token = :t"), 
            {"t": token}
        ).fetchone()
        
        if not invite:
            return add_cors_headers(jsonify({"error": "Invalid token reference context"})), 404
        if invite[2]:
            return add_cors_headers(jsonify({"error": "This invitation link has already been used"})), 400
        if invite[3] < datetime.utcnow():
            return add_cors_headers(jsonify({"error": "This invitation link has expired"})), 400
            
        return add_cors_headers(jsonify({
            "status": "valid",
            "email": invite[0],
            "target_role": invite[1]
        })), 200
    except Exception as e:
        log_error(e)
        return add_cors_headers(jsonify({"error": "Internal verification pipeline read failure"})), 500


@auth_bp.route("/auth/accept-invite", methods=["POST"])
def accept_invite():
    data = request.get_json() or {}
    token = data.get("token")
    username = data.get("username", "").strip()
    full_name = data.get("full_name", "").strip()
    password = data.get("password", "").strip()
    
    if not all([token, username, full_name, password]):
        return add_cors_headers(jsonify({"error": "All explicit profile parameters are strictly mandatory"})), 400
        
    try:
        invite_query = """
            SELECT invitation_id, email, target_role, is_used, expires_at 
            FROM invitations 
            WHERE token = :t 
            LIMIT 1
        """
        res = db.session.execute(text(invite_query), {"t": token})
        invite = res.mappings().fetchone()
        
        if not invite:
            return add_cors_headers(jsonify({"error": "Invalid verification link token configuration reference"})), 404
            
        if invite["is_used"] or invite["expires_at"] < datetime.utcnow():
            return add_cors_headers(jsonify({"error": "This invitation link has expired or has already been used"})), 400
            
        role_marker = str(invite["target_role"]).lower().strip()
        
        hashed_password = generate_password_hash(password, method='pbkdf2:sha256', salt_length=16)

        burn_token_query = """
            UPDATE invitations 
            SET is_used = TRUE 
            WHERE invitation_id = :id AND is_used = FALSE
        """
        update_result = db.session.execute(text(burn_token_query), {"id": invite["invitation_id"]})
        
        if update_result.rowcount == 0:
            db.session.rollback()
            return add_cors_headers(jsonify({"error": "This invitation is currently being processed or has already been consumed."})), 409

        db.session.execute(
            text("""
                INSERT INTO users (username, full_name, password, email, role)
                VALUES (:user, :name, :pass, :email, :role)
            """),
            {
                "user": username, 
                "name": full_name, 
                "pass": hashed_password,
                "email": invite["email"], 
                "role": role_marker
            }
        )
        
        db.session.commit()
        return add_cors_headers(jsonify({"message": f"Profile successfully established as a system {role_marker}!"})), 201

    except IntegrityError as ie:
        db.session.rollback()
        log_error(ie)
        return add_cors_headers(jsonify({"error": "Registration conflict: This Username or Email is already registered in the system."})), 409
    except Exception as e:
        db.session.rollback()
        log_error(e)
        return add_cors_headers(jsonify({"error": "Internal database transaction execution failure."})), 500