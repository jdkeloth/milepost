// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "MilepostApple",
    platforms: [
        .iOS(.v17),
        .macOS(.v14),
        .visionOS(.v1)
    ],
    products: [
        .executable(name: "MilepostApple", targets: ["MilepostApp"])
    ],
    targets: [
        .executableTarget(
            name: "MilepostApp",
            path: "Sources/MilepostApp",
            resources: [
                .process("Resources")
            ]
        )
    ]
)
