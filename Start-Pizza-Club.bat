@echo off
title Pizza Club
cd /d "%~dp0"
set "APP_JAR=%~dp0Pizza-Club.jar"

if not exist "%APP_JAR%" (
    echo The Pizza Club desktop archive was not found in:
    echo %~dp0
    pause
    exit /b 1
)

:: Use embedded portable JRE if available
if exist "%~dp0jre\bin\javaw.exe" (
    start "" "%~dp0jre\bin\javaw.exe" -jar "%APP_JAR%"
    exit /b
)
if exist "%~dp0jre\bin\java.exe" (
    start "" "%~dp0jre\bin\java.exe" -jar "%APP_JAR%"
    exit /b
)

:: Fallback: check system Java
where javaw >nul 2>nul
if %errorlevel% equ 0 (
    start "" javaw -jar "%APP_JAR%"
    exit /b
)

where java >nul 2>nul
if %errorlevel% equ 0 (
    start "" java -jar "%APP_JAR%"
    exit /b
)

:: Check common Java install paths
for /d %%i in ("C:\Program Files\Java\*") do (
    if exist "%%i\bin\javaw.exe" (
        start "" "%%i\bin\javaw.exe" -jar "%APP_JAR%"
        exit /b
    )
)

for /d %%i in ("C:\Program Files\OpenLogic\*") do (
    if exist "%%i\bin\javaw.exe" (
        start "" "%%i\bin\javaw.exe" -jar "%APP_JAR%"
        exit /b
    )
)

for /d %%i in ("C:\Program Files\Eclipse Adoptium\*") do (
    if exist "%%i\bin\javaw.exe" (
        start "" "%%i\bin\javaw.exe" -jar "%APP_JAR%"
        exit /b
    )
)

echo ============================================================
echo  Java runtime not found!
echo  Please make sure the "jre" folder is in the same directory.
echo ============================================================
pause
