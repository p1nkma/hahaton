@echo off
cd /d "%~dp0"
echo Запуск КиберЩит-55 на http://127.0.0.1:8080 ...
python run.py --port 8080
pause
