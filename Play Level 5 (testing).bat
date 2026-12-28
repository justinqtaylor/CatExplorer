@echo off
rem Opens Level 5 directly, for testing. Players get there through the portal in Level 4 once it is finished.
cd /d "%~dp0"
if not exist node_modules call npm install
call npx vite --open "/?level=ship"
