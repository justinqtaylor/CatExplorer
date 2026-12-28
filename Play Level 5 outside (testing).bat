@echo off
rem Opens the part of Level 5 outside the ship, for testing: the shuttle, the beam, the arms and the dish.
cd /d "%~dp0"
if not exist node_modules call npm install
call npx vite --open "/?level=space"
