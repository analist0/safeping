#!/bin/bash
# SafePing Backend Setup Script
# Run this script to set up the backend development environment

set -e

echo "=========================================="
echo "  SafePing Backend Setup"
echo "=========================================="

# Check Python version
echo ""
echo "[1/6] Checking Python version..."
python3 --version || { echo "Python 3 is not installed"; exit 1; }

# Create virtual environment
echo ""
echo "[2/6] Creating virtual environment..."
if [ ! -d "venv" ]; then
    python3 -m venv venv
    echo "Virtual environment created"
else
    echo "Virtual environment already exists"
fi

# Activate virtual environment
echo ""
echo "[3/6] Activating virtual environment..."
source venv/bin/activate

# Upgrade pip
echo ""
echo "[4/6] Upgrading pip..."
pip install --upgrade pip

# Install dependencies
echo ""
echo "[5/6] Installing dependencies..."
pip install -r requirements.txt

# Create .env if not exists
echo ""
echo "[6/6] Checking environment configuration..."
if [ ! -f ".env" ]; then
    cp .env.example .env
    echo "Created .env file from .env.example"
    echo "⚠️  Please edit .env with your configuration"
else
    echo ".env file already exists"
fi

# Check PostgreSQL
echo ""
echo "Checking PostgreSQL..."
if command -v psql &> /dev/null; then
    echo "PostgreSQL client found"
    if pg_isready &> /dev/null; then
        echo "PostgreSQL is running"
        
        # Try to create database if it doesn't exist
        if ! psql -lqt | cut -d \| -f 1 | grep -qw safeping; then
            echo "Creating database 'safeping'..."
            createdb safeping || echo "⚠️  Could not create database. Please create manually."
        else
            echo "Database 'safeping' already exists"
        fi
    else
        echo "⚠️  PostgreSQL is not running. Please start it."
    fi
else
    echo "⚠️  PostgreSQL not found. Please install it."
fi

echo ""
echo "=========================================="
echo "  Setup Complete!"
echo "=========================================="
echo ""
echo "Next steps:"
echo "1. Edit .env with your configuration"
echo "2. Ensure PostgreSQL is running"
echo "3. Run: python main.py"
echo ""
echo "API will be available at: http://localhost:8000"
echo "API docs at: http://localhost:8000/docs"
echo ""
