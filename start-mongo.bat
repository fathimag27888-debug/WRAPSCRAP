@echo off
REM Starts a local MongoDB on 127.0.0.1:27017 with data stored in .mongodb-data\db
title WRAPSCRAP - MongoDB
setlocal
cd /d "%~dp0"

netstat -ano | findstr /R /C:"127.0.0.1:27017 .*LISTENING" >nul 2>nul
if %errorlevel% equ 0 (
    echo [INFO] MongoDB is already running on 127.0.0.1:27017
    exit /b 0
)

set "MONGOD="
where mongod >nul 2>nul
if %errorlevel% equ 0 set "MONGOD=mongod"

if not defined MONGOD (
    for /d %%D in ("%LOCALAPPDATA%\Programs\mongodb-memory-server\mongodb-*") do (
        if exist "%%~D\mongod.exe" set "MONGOD=%%~D\mongod.exe"
    )
)
if not defined MONGOD (
    for %%F in ("%USERPROFILE%\.cache\mongodb-binaries\mongod-*.exe") do set "MONGOD=%%~F"
)
if not defined MONGOD (
    for %%F in ("%~dp0mongod-*.exe") do set "MONGOD=%%~F"
)

if not defined MONGOD (
    echo [ERROR] mongod not found. Install MongoDB or start Docker Desktop and run:
    echo         docker run -d --name wrapscrap-mongo -p 27017:27017 mongo:7
    exit /b 1
)

if not exist ".mongodb-data\db" mkdir ".mongodb-data\db"
if not exist ".mongodb-data\mongod.log" type nul > ".mongodb-data\mongod.log"

echo [INFO] Starting MongoDB with %MONGOD%
start "WRAPSCRAP MongoDB" /min "%MONGOD%" --dbpath "%~dp0.mongodb-data\db" --bind_ip 127.0.0.1 --port 27017 --logpath "%~dp0.mongodb-data\mongod.log"

for /l %%I in (1,1,30) do (
    netstat -ano | findstr /R /C:"127.0.0.1:27017 .*LISTENING" >nul 2>nul
    if not errorlevel 1 (
        echo [INFO] MongoDB is running on 127.0.0.1:27017
        exit /b 0
    )
    timeout /t 1 /nobreak >nul
)
echo [ERROR] MongoDB did not start. Check .mongodb-data\mongod.log
exit /b 1
