#!/usr/bin/env bash
# 点读翻译 · Mac / Linux 一键启动
# 双击（Mac）或在终端执行：bash 启动-Mac-Linux.command
cd "$(dirname "$0")" || exit 1
echo ""
echo "  正在启动 点读翻译 ..."
echo "  浏览器会自动打开；如果没有，请手动访问 http://localhost:8080/"
echo "  按 Ctrl+C 停止服务"
echo ""
if ! command -v node >/dev/null 2>&1; then
  echo "  [错误] 未检测到 Node.js。"
  echo "  Mac: brew install node  或到 https://nodejs.org 下载安装"
  echo "  Linux: sudo apt install nodejs  或 sudo dnf install nodejs"
  exit 1
fi
exec node serve.js
