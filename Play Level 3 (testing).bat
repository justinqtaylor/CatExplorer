@echo off
rem Opens Level 3 directly, while it is being built. It is not part of the website yet.
cd /d "%~dp0"
if not exist node_modules call npm install
call npx vite --open "/?level=beach"
