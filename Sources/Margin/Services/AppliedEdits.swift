import AppKit
import AVFoundation
import MarginKit

/// Everything the export studio does to one capture, to tell whether it
/// changed while the studio was open.
struct EditLook: Equatable {
    var style: ExportStyle
    var crop: CGRect
    var edit: ClipEdit
}

/// Each edited capture's own style, so it opens again as it was left. Others
/// start from the last style used.
enum ExportLooks {
    private static let key = "exportLooks"

    static func style(for id: UUID) -> ExportStyle? {
        guard let all = UserDefaults.standard.dictionary(forKey: key) as? [String: Data],
              let data = all[id.uuidString] else { return nil }
        return try? JSONDecoder().decode(ExportStyle.self, from: data)
    }

    static func set(_ style: ExportStyle, for id: UUID) {
        var all = (UserDefaults.standard.dictionary(forKey: key) as? [String: Data]) ?? [:]
        all[id.uuidString] = try? JSONEncoder().encode(style)
        UserDefaults.standard.set(all, forKey: key)
    }
}

/// Makes an edit what the archive shows: the styled picture, or for a
/// recording the edited video and a still from it. Runs after the studio
/// closes; a recording takes a moment, and says when it's done.
@MainActor
enum AppliedEdits {
    static func apply(entryID: UUID, store: EntryStore, source: URL, videoSource: URL, isVideo: Bool,
                      style: ExportStyle, crop: CGRect, setup: ExportRenderer.VideoSetup) {
        Task {
            if isVideo {
                note("Applying your edit…")
                let url = store.newImageURL(ext: "mp4")
                do {
                    try await ExportRenderer.exportVideo(from: videoSource, style: style, setup: setup, to: url) { _ in }
                } catch {
                    MarginLog.info("Couldn't apply the edit: \(error)")
                    try? FileManager.default.removeItem(at: url)
                    note("Couldn't apply the edit")
                    return
                }
                let poster = await VideoTools.poster(for: url)
                let still = poster.flatMap(png).flatMap { store.saveFile($0, ext: "png") }
                let length = await VideoTools.duration(of: url)
                store.applyEdit(entryID, image: still, media: url.lastPathComponent, duration: length)
                note("Edit applied")
            } else {
                let data = await Task.detached(priority: .userInitiated) {
                    ExportRenderer.picture(at: source).flatMap { ExportRenderer.png(ExportRenderer.cropped($0, to: crop), style: style) }
                }.value
                guard let data, let file = store.saveFile(data, ext: "png") else {
                    note("Couldn't apply the edit")
                    return
                }
                store.applyEdit(entryID, image: file, media: nil, duration: nil)
            }
        }
    }

    private static func png(_ image: CGImage) -> Data? {
        NSBitmapImageRep(cgImage: image).representation(using: .png, properties: [:])
    }

    /// A line at the bottom of the archive.
    private static func note(_ line: String) {
        NotificationCenter.default.post(name: CaptureDrag.moved, object: line)
    }
}
