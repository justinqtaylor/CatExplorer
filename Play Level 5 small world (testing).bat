@echo off
rem Opens the small round world of Level 5 directly, for testing. The usual way there is with the shuttle, see "Play Level 5 outside (testing).bat".
cd /d "%~dp0"
if not exist node_modules call npm install
call npx vite --open "/?level=planet"
