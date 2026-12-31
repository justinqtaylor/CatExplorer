@echo off
rem Opens Level 6 (Provincetown) directly, for testing. It is a draft: only this file opens it, not the website.
cd /d "%~dp0"
if not exist node_modules call npm install
call npx vite --open "/?level=town"
