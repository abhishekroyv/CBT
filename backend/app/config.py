import os

class Config:
    # Replace with your actual MySQL database credentials
    DB_USER = "root"
    DB_PASSWORD = "1234"
    DB_HOST = "localhost"
    DB_PORT = "3306"
    DB_NAME = "knowledgecheck2"
    
    SQLALCHEMY_DATABASE_URI = f"mysql+pymysql://root:root@:3306/knowledgecheck2"
    
    SQLALCHEMY_TRACK_MODIFICATIONS = False
