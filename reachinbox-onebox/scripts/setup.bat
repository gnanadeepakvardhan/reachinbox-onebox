@echo off
echo 🚀 Setting up ReachInbox Onebox...

REM Check if Node.js is installed
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Node.js is not installed. Please install Node.js 18+ first.
    pause
    exit /b 1
)

REM Check if Docker is installed
docker --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Docker is not installed. Please install Docker Desktop first.
    pause
    exit /b 1
)

echo ✅ Prerequisites check passed

REM Install dependencies
echo 📦 Installing dependencies...
npm install

REM Create .env file if it doesn't exist
if not exist .env (
    echo 📝 Creating .env file from template...
    copy .env.example .env
    echo ⚠️  Please edit .env file with your credentials before running the application
)

REM Start Docker services
echo 🐳 Starting Docker services (Elasticsearch & Qdrant)...
docker-compose up -d

REM Wait for services to be ready
echo ⏳ Waiting for services to be ready...
timeout /t 10 /nobreak >nul

REM Check if services are running
echo 🔍 Checking service health...

REM Check Elasticsearch
curl -s http://localhost:9200 >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ Elasticsearch is running
) else (
    echo ❌ Elasticsearch failed to start
)

REM Check Qdrant
curl -s http://localhost:6333 >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ Qdrant is running
) else (
    echo ❌ Qdrant failed to start
)

echo.
echo 🎉 Setup complete!
echo.
echo Next steps:
echo 1. Edit .env file with your IMAP credentials and API keys
echo 2. Run: npm run dev
echo 3. Open: http://localhost:4000
echo.
echo Required environment variables:
echo - GEMINI_API_KEY: Your Google Gemini API key
echo - IMAP_ACCOUNTS_JSON: JSON array of IMAP account configurations
echo - SLACK_WEBHOOK_URL: Slack webhook for notifications (optional)
echo - WEBHOOK_SITE_URL: Webhook.site URL for external triggers (optional)
echo.
pause
