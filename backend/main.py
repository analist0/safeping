#!/usr/bin/env python3
"""
SafePing Backend Server
Run this file to start the FastAPI server.
"""

import uvicorn
import os

if __name__ == "__main__":
    # Get host and port from environment or use defaults
    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", "8000"))
    reload = os.getenv("RELOAD", "true").lower() == "true"
    
    print(f"Starting SafePing Backend on {host}:{port}")
    print(f"API Docs available at http://{host}:{port}/docs")
    
    uvicorn.run(
        "app:app",
        host=host,
        port=port,
        reload=reload,
        log_level="info"
    )
