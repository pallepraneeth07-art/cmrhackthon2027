import os
import sys
from pathlib import Path

# Add backend/ to Python module search path for Vercel Serverless Functions
ROOT_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = ROOT_DIR / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("VERCEL", "1")

from app.main import app  # noqa: E402, F401
