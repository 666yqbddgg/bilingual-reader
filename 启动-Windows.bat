@echo off
chcp 65001 >nul
title 点读翻译 - 本地服务器
cd /d "%~dp0"
echo.
echo   正在启动 点读翻译 ...
echo   浏览器会自动打开；如果没有，请手动访问 http://localhost:8080/
echo   关闭窗口或按 Ctrl+C 即可停止服务
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo   [错误] 未检测到 Node.js。
  echo   请先到 https://nodejs.org 下载并安装（选 LTS 版，一路下一步即可）。
  echo   安装后重新双击本文件。
  echo.
  pause
  exit /b 1
)
node serve.js
pause
