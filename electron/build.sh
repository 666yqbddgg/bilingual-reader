#!/usr/bin/env bash
# 点读翻译 · 桌面版一键打包脚本
# 用法：
#   ./build.sh win      打包 Windows（安装版 + 免安装版 exe）
#   ./build.sh linux    打包 Linux（AppImage + deb）
#   ./build.sh mac      打包 macOS（Intel + Apple 芯片，zip）
#   ./build.sh all      一次性打包全部平台
set -e
cd "$(dirname "$0")"

# 用国内镜像加速 Electron 下载
export ELECTRON_MIRROR="${ELECTRON_MIRROR:-https://npmmirror.com/mirrors/electron/}"
# 不做代码签名（个人使用无需购买证书）
export CSC_IDENTITY_AUTO_DISCOVERY=false
export WINEDEBUG=-all

# Linux 上交叉打包 macOS 时，electron-builder 需要一个 darwin 原生模块的占位，
# 否则会报 Cannot find module 'dmg-license'。复制到 node_modules 即可。
if [ -d node_modules ]; then
  mkdir -p node_modules/dmg-license
  cp patches/dmg-license/package.json patches/dmg-license/index.js node_modules/dmg-license/ 2>/dev/null || true
fi

if ! command -v node >/dev/null 2>&1; then echo "请先安装 Node.js: https://nodejs.org"; exit 1; fi
if [ ! -d node_modules/electron-builder ]; then
  echo "首次运行，安装依赖..."
  npm install --no-audit --no-fund
  # npm 有时拦截 electron 的二进制下载，手动触发一次
  node node_modules/electron/install.js || true
fi

TARGET="${1:-all}"
echo "=== 打包目标: $TARGET ==="
case "$TARGET" in
  win)   npm run build:win ;;
  linux) npm run build:linux ;;
  mac)   npm run build:mac ;;
  all)   npm run build:all ;;
  *) echo "未知目标: $TARGET（可选 win/linux/mac/all）"; exit 1 ;;
esac
echo "=== 完成，产物在 dist/ ==="
