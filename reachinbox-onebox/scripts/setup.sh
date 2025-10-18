#!/bin/bash

echo "🚀 Setting up ReachInbox Onebox..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker Desktop first."
    exit 1
fi

echo "✅ Prerequisites check passed"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp .env.example .env
    echo "⚠️  Please edit .env file with your credentials before running the application"
fi

# Start Docker services
echo "🐳 Starting Docker services (Elasticsearch & Qdrant)..."
docker-compose up -d

# Wait for services to be ready
echo "⏳ Waiting for services to be ready..."
sleep 10

# Check if services are running
echo "🔍 Checking service health..."

# Check Elasticsearch
if curl -s http://localhost:9200 > /dev/null; then
    echo "✅ Elasticsearch is running"
else
    echo "❌ Elasticsearch failed to start"
fi

# Check Qdrant
if curl -s http://localhost:6333 > /dev/null; then
    echo "✅ Qdrant is running"
else
    echo "❌ Qdrant failed to start"
fi

echo ""
echo "🎉 Setup complete!"
echo ""
echo "Next steps:"
echo "1. Edit .env file with your IMAP credentials and API keys"
echo "2. Run: npm run dev"
echo "3. Open: http://localhost:4000"
echo ""
echo "Required environment variables:"
echo "- GEMINI_API_KEY: Your Google Gemini API key"
echo "- IMAP_ACCOUNTS_JSON: JSON array of IMAP account configurations"
echo "- SLACK_WEBHOOK_URL: Slack webhook for notifications (optional)"
echo "- WEBHOOK_SITE_URL: Webhook.site URL for external triggers (optional)"
