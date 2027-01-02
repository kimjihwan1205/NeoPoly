// Optional macOS authoring step: swift scripts/analyze-covers.swift
// The web app ships only the small set of normalized subject rectangles. It never
// sends images to a service or requires Vision to run a build.
import Foundation
import Vision

let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
let manifest = try JSONSerialization.jsonObject(with: Data(contentsOf: root.appendingPathComponent("src/imageVariants.json"))) as! [String: [Any]]
var subjects = [String: [Double]]()
for (src, entry) in manifest.sorted(by: { $0.key < $1.key }) {
    guard src.hasPrefix("/images/work_") || src.hasPrefix("/images/Discover_in_orc") || src.hasPrefix("/images/orc_3DF/") else { continue }
    let name = entry[0] as! String
    let width = min(entry[1] as! Int, 864)
    let url = root.appendingPathComponent("public/webp/\(name)-\(width).webp")
    let object = VNGenerateObjectnessBasedSaliencyImageRequest()
    let face = VNDetectFaceRectanglesRequest()
    try VNImageRequestHandler(url: url).perform([object, face])
    guard let best = object.results?.first?.salientObjects?.max(by: { $0.confidence < $1.confidence }) else { continue }
    var rect = best.boundingBox
    // Ignore incidental faces outside the dominant subject.
    if let head = face.results?.first(where: { $0.boundingBox.intersects(rect) }) {
        rect = rect.union(head.boundingBox)
    }
    subjects[src] = [rect.minX, 1-rect.maxY, rect.width, rect.height].map { (Double($0) * 1000).rounded() / 1000 }
}
let encoder = JSONEncoder()
encoder.outputFormatting = [.withoutEscapingSlashes, .sortedKeys]
let json = try encoder.encode(subjects)
let output = String(decoding: json, as: UTF8.self).replacingOccurrences(of: "],", with: "],\n") + "\n"
try output.write(to: root.appendingPathComponent("src/subjectBounds.json"), atomically: true, encoding: .utf8)
print("Analyzed \(subjects.count) local covers")
