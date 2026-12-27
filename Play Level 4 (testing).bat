@echo off
rem Opens Level 4 directly, for testing. Players get there through the portal in Level 3.
cd /d "%~dp0"
if not exist node_modules call npm install
call npx vite --open "/?level=market"
