import logging
import traceback
from flask import Blueprint, request, make_response, jsonify

# Configure a clean development-phase console logger
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] in %(module)s: %(message)s",
)
logger = logging.getLogger("dev_logger")

def log_error(exception):
    """
    Spits out full traceback stacks directly onto your terminal window.
    Call this inside 'except Exception as e' catch blocks.
    """
    logger.error(" BACKEND CRASH DETECTED")
    logger.error(f"Exception Type/Message: {str(exception)}")
    logger.error("▼ --- FULL DEBUG TRACEBACK STACK BELOW --- ▼")
    logger.error(traceback.format_exc())
    logger.error("▲ --- END OF TRACEBACK STACK --- ▲")

def add_cors_headers(response):
    """
    Attaches critical security headers allowing cross-origin resource sharing
    with the React frontend asset pipeline.
    """
    response.headers.add("Access-Control-Allow-Origin", "http://localhost:5173")
    response.headers.add("Access-Control-Allow-Headers", "Content-Type,Authorization")
    response.headers.add("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS")
    response.headers.add("Access-Control-Allow-Credentials", "true")
    return response

def setup_preflight(blueprint: Blueprint):
    """
    Dynamically injects unified preflight handling rules onto a Flask Blueprint.
    """
    @blueprint.before_request
    def handle_preflight():
        if request.method == "OPTIONS":
            response = make_response(jsonify({"message": "Preflight OK"}), 200)
            return add_cors_headers(response)