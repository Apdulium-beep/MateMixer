@echo off
cd /d "%~dp0"
if not exist platform-tools\adb.exe (
 echo Missing platform-tools\adb.exe
 pause
 exit /b 1
)
platform-tools\adb.exe -d reverse tcp:48731 tcp:48731
if errorlevel 1 (
 echo Connect one tablet with USB debugging enabled and approve this PC on the tablet.
 pause
 exit /b 1
)
echo USB ready. Scan the USB QR code in MateMixer.
pause
