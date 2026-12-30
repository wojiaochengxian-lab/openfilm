import SwiftUI
import AppKit
import AVFoundation
import UniformTypeIdentifiers

@MainActor
final class ConverterModel: ObservableObject {
    @Published var files: [URL] = []
    @Published var outputFolder: URL?
    @Published var isConverting = false
    @Published var progress: Double = 0
    @Published var status = "把视频拖到窗口中，或点击“添加视频”"
    @Published var currentFile = ""
    @Published var completed = 0

    func add(_ urls: [URL]) {
        for url in urls where url.isFileURL {
            if !files.contains(url) { files.append(url) }
        }
        if !files.isEmpty { status = "已添加 \(files.count) 个视频" }
    }

    func chooseFiles() {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [.movie, .mpeg4Movie, .quickTimeMovie]
        panel.allowsMultipleSelection = true
        panel.canChooseDirectories = false
        if panel.runModal() == .OK { add(panel.urls) }
    }

    func chooseFolder() {
        let panel = NSOpenPanel()
        panel.canChooseDirectories = true
        panel.canChooseFiles = false
        panel.canCreateDirectories = true
        panel.prompt = "选择保存位置"
        if panel.runModal() == .OK, let url = panel.url {
            outputFolder = url
        }
    }

    func remove(_ url: URL) { files.removeAll { $0 == url } }
    func clear() { files.removeAll(); status = "把视频拖到窗口中，或点击“添加视频”" }

    func start() {
        guard !files.isEmpty else { status = "请先添加视频"; return }
        guard let folder = outputFolder else { status = "请先选择保存位置"; return }
        guard !isConverting else { return }
        isConverting = true
        completed = 0
        progress = 0
        Task {
            let batch = files
            for (index, url) in batch.enumerated() {
                currentFile = url.lastPathComponent
                status = "正在转换 \(index + 1) / \(batch.count)"
                do {
                    try await exportVideo(url, to: uniqueDestination(for: url, in: folder))
                    completed += 1
                } catch {
                    status = "转换失败：\(url.lastPathComponent) — \(error.localizedDescription)"
                }
                progress = Double(index + 1) / Double(batch.count)
            }
            isConverting = false
            currentFile = ""
            if completed == batch.count {
                status = "全部完成：\(completed) 个文件已保存"
            } else {
                status = "完成 \(completed) / \(batch.count)，失败文件请重新尝试"
            }
        }
    }

    private func uniqueDestination(for source: URL, in folder: URL) -> URL {
        let base = source.deletingPathExtension().lastPathComponent + "-微信版"
        var candidate = folder.appendingPathComponent(base).appendingPathExtension("m4v")
        var n = 2
        while FileManager.default.fileExists(atPath: candidate.path) {
            candidate = folder.appendingPathComponent("\(base)-\(n)").appendingPathExtension("m4v")
            n += 1
        }
        return candidate
    }

    private func exportVideo(_ source: URL, to destination: URL) async throws {
        let asset = AVURLAsset(url: source)
        guard let session = AVAssetExportSession(asset: asset, presetName: AVAssetExportPresetHighestQuality) else {
            throw NSError(domain: "M4VConverter", code: 1, userInfo: [NSLocalizedDescriptionKey: "无法创建视频转换任务"])
        }
        let supported = session.supportedFileTypes
        guard supported.contains(.mp4) else {
            throw NSError(domain: "M4VConverter", code: 2, userInfo: [NSLocalizedDescriptionKey: "系统转换器不支持 MP4 容器输出"])
        }
        session.outputURL = destination
        session.outputFileType = .mp4
        session.shouldOptimizeForNetworkUse = true

        let ticker = Timer.scheduledTimer(withTimeInterval: 0.2, repeats: true) { [weak session, weak self] _ in
            guard let session else { return }
            Task { @MainActor in
                self?.status = "正在转换：\(source.lastPathComponent)  ·  \(Int(session.progress * 100))%"
            }
        }
        await withCheckedContinuation { continuation in
            session.exportAsynchronously { continuation.resume() }
        }
        ticker.invalidate()
        if session.status == .completed {
            // MP4 and M4V use the same ISO base media container; the .m4v extension is intentional.
            return
        }
        try? FileManager.default.removeItem(at: destination)
        throw session.error ?? NSError(domain: "M4VConverter", code: 3, userInfo: [NSLocalizedDescriptionKey: "转换未完成"])
    }
}

struct ContentView: View {
    @StateObject private var model = ConverterModel()
    @State private var isDropTargeted = false

    var body: some View {
        VStack(spacing: 18) {
            HStack(spacing: 10) {
                Image(systemName: "film.stack.fill").font(.system(size: 25)).foregroundStyle(.blue)
                VStack(alignment: .leading, spacing: 2) {
                    Text("M4V 转换助手").font(.system(size: 20, weight: .semibold))
                    Text("Mac 视频转换 · Windows 微信发送").font(.system(size: 11)).foregroundStyle(.secondary)
                }
                Spacer()
                Label("始终置顶", systemImage: "pin.fill")
                    .font(.system(size: 11, weight: .medium))
                    .padding(.horizontal, 10).padding(.vertical, 6)
                    .background(Color.blue.opacity(0.12), in: Capsule())
                    .foregroundStyle(.blue)
            }

            ZStack {
                RoundedRectangle(cornerRadius: 16)
                    .fill(isDropTargeted ? Color.blue.opacity(0.12) : Color(nsColor: .controlBackgroundColor))
                RoundedRectangle(cornerRadius: 16)
                    .strokeBorder(style: StrokeStyle(lineWidth: 1.5, dash: [7, 5]))
                    .foregroundStyle(isDropTargeted ? Color.blue : Color.secondary.opacity(0.45))
                VStack(spacing: 10) {
                    Image(systemName: "arrow.down.doc")
                        .font(.system(size: 34, weight: .light))
                        .foregroundStyle(.blue)
                    Text(isDropTargeted ? "松开鼠标，添加视频" : "把视频直接拖到这里")
                        .font(.system(size: 17, weight: .semibold))
                    Text("支持 MP4、MOV、M4V，可一次拖入多个文件")
                        .font(.system(size: 12)).foregroundStyle(.secondary)
                    Button("添加视频") { model.chooseFiles() }
                        .buttonStyle(.bordered)
                        .padding(.top, 2)
                }
                .padding(22)
            }
            .frame(height: 165)
            .onDrop(of: [UTType.fileURL], isTargeted: $isDropTargeted) { providers in
                var accepted = false
                for provider in providers {
                    _ = provider.loadObject(ofClass: NSURL.self) { object, _ in
                        guard let nsURL = object as? NSURL, let url = nsURL as URL? else { return }
                        Task { @MainActor in model.add([url]) }
                    }
                    accepted = true
                }
                return accepted
            }

            HStack {
                Text("待转换视频").font(.system(size: 13, weight: .semibold))
                Text("\(model.files.count) 个").font(.system(size: 11)).foregroundStyle(.secondary)
                Spacer()
                Button("清空列表") { model.clear() }.disabled(model.files.isEmpty || model.isConverting)
            }

            ScrollView {
                VStack(spacing: 7) {
                    if model.files.isEmpty {
                        Text("尚未添加视频").font(.system(size: 12)).foregroundStyle(.tertiary).frame(maxWidth: .infinity).padding(.vertical, 16)
                    } else {
                        ForEach(model.files, id: \.self) { url in
                            HStack(spacing: 9) {
                                Image(systemName: "video.fill").foregroundStyle(.blue)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(url.lastPathComponent).font(.system(size: 12, weight: .medium)).lineLimit(1)
                                    Text(url.deletingLastPathComponent().path).font(.system(size: 10)).foregroundStyle(.secondary).lineLimit(1)
                                }
                                Spacer()
                                Button { model.remove(url) } label: { Image(systemName: "xmark.circle.fill").foregroundStyle(.secondary) }
                                    .buttonStyle(.plain).disabled(model.isConverting)
                            }
                            .padding(9)
                            .background(Color(nsColor: .controlBackgroundColor), in: RoundedRectangle(cornerRadius: 9))
                        }
                    }
                }
            }
            .frame(maxHeight: 130)

            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text("保存位置").font(.system(size: 11, weight: .medium)).foregroundStyle(.secondary)
                    Text(model.outputFolder?.path ?? "尚未选择文件夹").font(.system(size: 11)).lineLimit(1).foregroundStyle(model.outputFolder == nil ? .secondary : .primary)
                }
                Spacer()
                Button("选择文件夹") { model.chooseFolder() }.disabled(model.isConverting)
            }
            .padding(11)
            .background(Color(nsColor: .controlBackgroundColor), in: RoundedRectangle(cornerRadius: 10))

            VStack(spacing: 7) {
                ProgressView(value: model.progress)
                HStack {
                    Text(model.status).font(.system(size: 11)).foregroundStyle(.secondary).lineLimit(1)
                    Spacer()
                    if model.isConverting { Text("\(Int(model.progress * 100))%").font(.system(size: 11, weight: .medium).monospacedDigit()) }
                }
            }

            Button(action: model.start) {
                HStack {
                    if model.isConverting { ProgressView().controlSize(.small) }
                    Text(model.isConverting ? "正在转换…" : "开始转换为 M4V")
                }
                .frame(maxWidth: .infinity).padding(.vertical, 7)
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
            .disabled(model.isConverting || model.files.isEmpty || model.outputFolder == nil)

            Text("优先使用系统高质量转码，输出 H.264/AAC 兼容文件；原视频不会被覆盖。")
                .font(.system(size: 10)).foregroundStyle(.tertiary)
        }
        .padding(20)
        .frame(minWidth: 570, minHeight: 650)
        .background(Color(nsColor: .windowBackgroundColor))
        .onAppear {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
                for window in NSApp.windows {
                    window.level = .floating
                    window.collectionBehavior.insert(.canJoinAllSpaces)
                    window.title = "M4V 转换助手"
                }
            }
        }
    }
}

@main
struct M4VConverterApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
        }
        .windowStyle(.hiddenTitleBar)
        .defaultSize(width: 620, height: 700)
    }
}
