@echo off
rem Opens Level 2 directly, for testing. Players get there through the portal in Level 1.
cd /d "%~dp0"
if not exist node_modules call npm install
call npx vite --open "/?level=alps"
