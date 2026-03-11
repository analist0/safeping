#!/bin/bash
# SafePing Mobile App Setup Script
# Run this script to set up the mobile development environment

set -e

echo "=========================================="
echo "  SafePing Mobile App Setup"
echo "=========================================="

# Check Node.js version
echo ""
echo "[1/5] Checking Node.js version..."
node --version || { echo "Node.js is not installed"; exit 1; }

# Check npm
echo ""
echo "[2/5] Checking npm..."
npm --version || { echo "npm is not installed"; exit 1; }

# Check Expo CLI
echo ""
echo "[3/5] Checking Expo CLI..."
if ! command -v expo &> /dev/null; then
    echo "Installing Expo CLI globally..."
    npm install -g expo-cli
else
    echo "Expo CLI already installed"
fi

# Install dependencies
echo ""
echo "[4/5] Installing dependencies..."
npm install

# Create .env if not exists
echo ""
echo "[5/5] Checking environment configuration..."
if [ ! -f ".env" ]; then
    cp .env.example .env
    echo "Created .env file from .env.example"
    echo "⚠️  Please edit .env with your API URL"
else
    echo ".env file already exists"
fi

echo ""
echo "=========================================="
echo "  Setup Complete!"
echo "=========================================="
echo ""
echo "Next steps:"
echo "1. Edit .env with your backend API URL"
echo "2. Find your computer's IP address:"
echo "   Mac/Linux: ipconfig getifaddr en0"
echo "   Windows: ipconfig"
echo "3. Update EXPO_PUBLIC_API_URL in .env"
echo "4. Run: npx expo start"
echo ""
echo "Then scan the QR code with Expo Go app"
echo ""
