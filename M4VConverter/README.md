# M4V 转换助手 2.0（Mac 原生窗口版）

- SwiftUI 原生窗口，启动即显示操作界面。
- 窗口 level 设置为 floating，并加入所有桌面空间。
- 支持 Finder 文件拖入窗口、批量转换、选择输出目录、进度提示。
- 通过 AVFoundation 的高质量导出预设转换为 MP4 容器，并以 .m4v 扩展名输出；目标是 H.264/AAC 兼容性。
- 不使用旧版 AppleM4V1080pHD 的 avconvert 命令。
- 原文件不覆盖。

构建由 GitHub Actions 的 macOS 15 runner 完成，用户本机无需安装 Xcode/Swift/FFmpeg。
注意：CI 构建的 App 为 ad-hoc 签名，未进行 Developer ID 公证；首次打开可能需要 Finder 右键/Control-点按“打开”。需要实际 macOS 播放测试与微信 Windows 发送测试后才能视为验收完成。
