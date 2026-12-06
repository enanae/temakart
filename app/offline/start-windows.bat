@echo off
rem Starts temakart on this computer only. Needs Python 3.
cd /d "%~dp0"
where py >nul 2>nul && (py -3 serve.py & goto :eof)
where python >nul 2>nul && (python serve.py & goto :eof)
echo Python 3 was not found. Ask your IT support to install Python 3, then run this file again.
pause
