@echo off
cd /d "%~dp0"
set "PORT=4949"
echo Leave this window open while playing Poly Piglet.
node scripts\serve.js --open
if errorlevel 1 pause
