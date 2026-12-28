// swift-tools-version: 6.0
import PackageDescription
let package = Package(
    name: "Snippet",
    platforms: [.macOS(.v14), .iOS(.v17)],
    targets: [
        .target(name: "WrongWay"),
        .target(name: "RightWay"),
        .testTarget(name: "RightWayTests", dependencies: ["RightWay"]),
    ]
)
