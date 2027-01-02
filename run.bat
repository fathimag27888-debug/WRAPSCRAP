@echo off
title WRAPSCRAP - Doorstep Recycling & Scrap Marketplace
setlocal
cd /d "%~dp0"

echo ============================================
echo   WRAPSCRAP - Your Waste. Our Responsibility.
echo   Doorstep Recycling ^& Scrap Marketplace
echo ============================================
echo.

REM Check for Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH.
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

REM Check for pnpm
where pnpm >nul 2>nul
if %errorlevel% neq 0 (
    echo [INFO] pnpm not found. Installing pnpm globally...
    npm install -g pnpm
    if %errorlevel% neq 0 (
        echo [ERROR] Failed to install pnpm.
        pause
        exit /b 1
    )
)

REM Check for dependencies
if not exist node_modules (
    echo [INFO] Dependencies not installed. Running pnpm install...
    call pnpm install
    if %errorlevel% neq 0 (
        echo [ERROR] pnpm install failed.
        pause
        exit /b 1
    )
)

REM Check for .env
if not exist .env (
    echo [WARN] .env file not found. Copying from .env.example...
    copy /Y .env.example .env >nul
    echo [INFO] Created .env from template. Update Razorpay keys before testing payments.
    echo.
)

REM Ensure local PostgreSQL is running (the API database monitor also starts it if needed)
docker compose up -d postgres >nul 2>nul
if %errorlevel% neq 0 (
    echo [WARN] Could not start PostgreSQL with Docker. The API will try to start it automatically.
)

echo [INFO] WRAPSCRAP Frontend ^& Backend Launcher
echo.

:MAIN_MENU
echo ============================================
echo   Please select an option:
echo ============================================
echo.
echo   [1] Start Both (Backend + Frontend) - Default
echo   [2] Backend Only (NestJS API - port 4000)
echo   [3] Frontend Only (Next.js Web - port 3000)
echo   [4] Seed Database (materials, coupons, demo accounts)
echo   [5] Exit
echo.
set /p choice="Enter your choice (1-5): "

if "%choice%"=="1" goto START_BOTH
if "%choice%"=="2" goto BACKEND_ONLY
if "%choice%"=="3" goto FRONTEND_ONLY
if "%choice%"=="4" goto SEED_DB
if "%choice%"=="5" goto END

echo [ERROR] Invalid choice. Please try again.
timeout /t 2 /nobreak >nul
goto MAIN_MENU

:START_BOTH
echo.
echo [INFO] Starting WRAPSCRAP - Both services...
echo.
echo [INFO] Ensure PostgreSQL is running on localhost:5432
echo [INFO] Ensure Redis is running on redis://127.0.0.1:6379
echo.

echo [INFO] Starting NestJS API on port 4000...
start "WRAPSCRAP API" cmd /k "cd apps\api && pnpm dev"

timeout /t 5 /nobreak >nul

echo [INFO] Starting Next.js Web on port 3000...
start "WRAPSCRAP Web" cmd /k "cd apps\web && pnpm dev"

timeout /t 8 /nobreak >nul

echo.
echo ============================================
echo   WRAPSCRAP is starting...
echo ============================================
echo.
echo   Marketplace: http://localhost:3000
echo   Customer:    http://localhost:3000/customer
echo   Basket:      http://localhost:3000/basket
echo   API:         http://localhost:4000
echo   API Docs:    http://localhost:4000/api/docs
echo.
echo   Default Admin:    +919900000001 / Wrapscrap@2026
echo   Default Customer: +919845000022 / Wrapscrap@2026
echo   Default Collector:+919845000011 / Wrapscrap@2026
echo   Default Recycler: +919845000033 / Wrapscrap@2026
echo.
echo   Razorpay test/mock checkout is configured via .env.
echo   To seed the database, choose option [4] or run: pnpm seed
echo   To stop services gracefully, press Ctrl+C in the API and Web terminal windows.
echo.
pause >nul
start http://localhost:3000
goto MAIN_MENU

:BACKEND_ONLY
echo.
echo [INFO] Starting WRAPSCRAP Backend Only...
echo.
echo [INFO] Ensure PostgreSQL is running on localhost:5432
echo [INFO] Ensure Redis is running on redis://127.0.0.1:6379
echo.
echo [INFO] Starting NestJS API on port 4000...
cmd /k "cd apps\api && pnpm dev"
goto MAIN_MENU

:FRONTEND_ONLY
echo.
echo [INFO] Starting WRAPSCRAP Frontend Only...
echo.
echo [INFO] Ensure the API is running at http://localhost:4000
echo.
echo [INFO] Starting Next.js Web on port 3000...
cmd /k "cd apps\web && pnpm dev"
goto MAIN_MENU

:SEED_DB
echo.
echo [INFO] Seeding WRAPSCRAP database (materials, coupons, demo accounts)...
echo [INFO] Ensure PostgreSQL is running on localhost:5432
echo.
call pnpm seed
if %errorlevel% neq 0 (
    echo [ERROR] Database seed failed. Check PostgreSQL and try again.
) else (
    echo [INFO] Database seed complete.
)
echo.
pause
goto MAIN_MENU

:END
echo.
echo [INFO] Exiting WRAPSCRAP launcher.
endlocal
exit /b 0
