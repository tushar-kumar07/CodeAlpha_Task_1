#!/bin/bash
set -e
echo ""
echo "🚀 ProjectFlow v2 — Backend Setup"
echo "=================================="
cd "$(dirname "$0")/backend"
echo "📦 Installing dependencies..."
npm install --silent
if [ ! -f .env ]; then
  cp .env.example .env
  echo "✅ Created .env from example"
fi
echo "🌱 Seeding demo data..."
npm run seed
echo ""
echo "✅ Done! Start the server with:"
echo "   cd backend && npm run dev"
echo ""
echo "Then open index.html in your browser."
echo ""
