from flask import Flask, jsonify
from flask_cors import CORS
from config import Config
from models import db
from routes.auth import auth_bp
from routes.questions import questions_bp
from routes.topics import topics_bp
from routes.job_roles import job_roles_bp
from routes.exams_admin import exams_admin_bp
from routes.exams_testing import exams_testing_bp
from routes.questions_coding import questions_coding_bp
from routes.questions import questions_bp  # adjust module name if it lives in another file




app = Flask(__name__)
app.config.from_object(Config)

# Enable standard CORS globally across all paths and blueprints cleanly
CORS(app)

# Initialize the database configurations
db.init_app(app)

'''app.register_blueprint(admin_bp, url_prefix='/api')
app.register_blueprint(student_bp, url_prefix='/api')'''
app.register_blueprint(auth_bp, url_prefix='/api')
app.register_blueprint(questions_bp, url_prefix='/api') 
app.register_blueprint(topics_bp, url_prefix='/api')
app.register_blueprint(job_roles_bp, url_prefix='/api')
app.register_blueprint(exams_admin_bp, url_prefix='/api')
app.register_blueprint(exams_testing_bp, url_prefix='/api')
app.register_blueprint(questions_coding_bp, url_prefix='/api')


@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({
        "status": "healthy", 
        "message": "Flask is running and successfully linked to your database configurations!"
    })
@app.route('/api/seed-admin', methods=['GET'])
def seed_admin_route():
    from models import User, db
    from werkzeug.security import generate_password_hash
    
    username = "admin"
    plaintext_password = "admin123"
    
    # Generate the hash using your system's exact Werkzeug version
    hashed_password = generate_password_hash(plaintext_password)
    
    try:
        user = User.query.filter_by(username=username).first()
        if user:
            user.password = hashed_password
            user.role = 'admin'
            user.email = 'admin@mail.com'
            user.full_name = 'System Administrator'
            message = "Admin password updated successfully!"
        else:
            new_admin = User(
                username=username,
                password=hashed_password,
                email='admin@mail.com',
                full_name='System Administrator',
                role='admin'
            )
            db.session.add(new_admin)
            message = "Admin user created successfully!"
            
        db.session.commit()
        return jsonify({"status": "success", "message": message})
    except Exception as e:
        db.session.rollback()
        return jsonify({"status": "error", "message": str(e)}), 500
    
if __name__ == '__main__':
    app.run(debug=True, host="0.0.0.0", port=5000)