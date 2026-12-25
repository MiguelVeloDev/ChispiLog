@echo off
setlocal
cd /d "%~dp0"
title FRAME - Vista previa movil
echo =======================================
echo   FRAME - Vista previa en la red local
echo =======================================
echo Carpeta del proyecto: %CD%
echo.
if not exist package.json (
  echo ERROR: no se encontro package.json en esta carpeta.
  echo Mueve este archivo a la carpeta principal del proyecto FRAME.
  goto :finish
)
where npm.cmd >nul 2>nul
if errorlevel 1 if exist "C:\Program Files\nodejs\npm.cmd" set "PATH=C:\Program Files\nodejs;%PATH%"
where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo ERROR: no se encontro npm. Instala Node.js o abre el proyecto desde el equipo donde esta instalado.
  goto :finish
)
echo Deja esta ventana abierta mientras pruebas FRAME.
echo Conecta el iPhone a la misma Wi-Fi y abre en Safari la direccion Network que aparezca abajo.
echo Para detener el servidor, pulsa Ctrl+C.
echo.
call npm.cmd run dev -- --host 0.0.0.0 --port 5173
if errorlevel 1 echo.
if errorlevel 1 echo El servidor se cerro con un error. Lee el mensaje anterior.
:finish
echo.
pause
