'use strict';
// 在 Linux 上交叉打包 macOS 时，electron-builder 会 require 一个仅支持 darwin 的原生模块。
// 本项目未配置 DMG 许可协议文件（改用 zip 分发），该函数不会被真正调用，故提供占位实现。
async function dmgLicenseFromJSON() {}
module.exports = { dmgLicenseFromJSON };
