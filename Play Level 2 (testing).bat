@echo off
rem Opens the unfinished Level 2 directly. Players cannot reach it, and the website leaves it out.
cd /d "%~dp0"
if not exist node_modules call npm install
call npx vite --open "/?level=alps"
