from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.database import engine, Base
from app.api.v1.endpoints import memories

# Automatically create database tables on startup
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Memento API", version="1.0.0")

# Enable CORS for React frontend (Vite runs on port 5173 by default)
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(memories.router, prefix="/api/v1")

@app.get("/")
def read_root():
    return {"message": "Welcome to the Memento API!"}

@app.get("/health")
def health_check():
    return {"status": "healthy"}