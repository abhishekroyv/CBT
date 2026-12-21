import os

class Config:
    # Wrap values in quotes so Python reads them as strings
    DB_USER = "root"
    DB_PASSWORD = "1234"
    DB_HOST = "localhost"
    DB_PORT = "3306"
    DB_NAME = "knowledgecheck2"
    
    # Dynamically inject the variables into the connection URI
    SQLALCHEMY_DATABASE_URI = f"mysql+pymysql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
