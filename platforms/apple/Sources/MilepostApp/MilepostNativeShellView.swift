// Milepost Unified Native Mobile UI — Aviation Obsidian (#0A1016) & Champagne Gold (#D9A74A)
// Identical visual design & navigation grammar across Apple, Android & HarmonyOS NEXT!

import SwiftUI

public enum MilepostLoungeTheme {
    public static let obsidian = Color(red: 10/255, green: 16/255, blue: 22/255)      // #0A1016
    public static let surface = Color(red: 19/255, green: 29/255, blue: 39/255)       // #131D27
    public static let border = Color(red: 34/255, green: 50/255, blue: 66/255)        // #223242
    public static let gold = Color(red: 217/255, green: 167/255, blue: 74/255)        // #D9A74A
    public static let emerald = Color(red: 16/255, green: 185/255, blue: 129/255)     // #10B981
    public static let pearl = Color(red: 243/255, green: 246/255, blue: 250/255)      // #F3F6FA
    public static let slate = Color(red: 149/255, green: 166/255, blue: 184/255)      // #95A6B8
}

public struct MilepostNativeShellView: View {
    @ObservedObject var controller: MilepostWebController
    @ObservedObject var biometricGate: MilepostBiometricGate
    @State private var showMoreSheet = false
    @State private var showCountryPicker = false

    private let countries = [
        ("SG", "Singapore"), ("AU", "Australia"), ("US", "United States"),
        ("UK", "United Kingdom"), ("HK", "Hong Kong"), ("MY", "Malaysia"),
        ("JP", "Japan"), ("CA", "Canada"), ("GLOBAL", "Global")
    ]

    public var body: some View {
        ZStack {
            MilepostLoungeTheme.obsidian.ignoresSafeArea()

            VStack(spacing: 0) {
                topAviationBar
                Divider().background(MilepostLoungeTheme.border)

                if let lockdown = controller.lockdownBanner {
                    lockdownView(message: lockdown)
                } else {
                    ZStack {
                        MilepostPlatformWebView(webView: controller.webView)
                        if controller.isLoading {
                            ProgressView("Connecting to Milepost Aegis Edge…")
                                .tint(MilepostLoungeTheme.gold)
                                .foregroundStyle(MilepostLoungeTheme.pearl)
                                .padding(20)
                                .background(MilepostLoungeTheme.surface)
                                .clipShape(RoundedRectangle(cornerRadius: 14))
                        }
                    }
                }

                Divider().background(MilepostLoungeTheme.border)
                bottomFloatingDock
            }

            if biometricGate.isLocked {
                biometricOverlay
            }
        }
        .preferredColorScheme(.dark)
        .sheet(isPresented: $showMoreSheet) {
            moreToolsSheet
        }
        .confirmationDialog("Select Milepost Region", isPresented: $showCountryPicker) {
            ForEach(countries, id: \.0) { code, label in
                Button("\(code) · \(label)") {
                    controller.setCountry(code)
                }
            }
            Button("Cancel", role: .cancel) {}
        }
    }

    private var topAviationBar: some View {
        HStack(spacing: 10) {
            // Gold Aviation Crest
            ZStack {
                RoundedRectangle(cornerRadius: 10)
                    .fill(MilepostLoungeTheme.gold)
                    .frame(width: 34, height: 34)
                Image(systemName: "airplane.departure")
                    .font(.system(size: 16, weight: .bold))
                    .foregroundStyle(MilepostLoungeTheme.obsidian)
            }

            VStack(alignment: .leading, spacing: 1) {
                Text("MILEPOST")
                    .font(.system(size: 15, weight: .heavy, design: .rounded))
                    .tracking(1.6)
                    .foregroundStyle(MilepostLoungeTheme.pearl)
                HStack(spacing: 5) {
                    Circle().fill(MilepostLoungeTheme.emerald).frame(width: 6, height: 6)
                    Text("Aegis Protected · SG PDPA")
                        .font(.system(size: 10, weight: .medium))
                        .foregroundStyle(MilepostLoungeTheme.slate)
                }
            }

            Spacer()

            Button {
                showCountryPicker = true
            } label: {
                Text(controller.activeCountry)
                    .font(.system(size: 11, weight: .bold, design: .monospaced))
                    .foregroundStyle(MilepostLoungeTheme.gold)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(MilepostLoungeTheme.surface)
                    .overlay(RoundedRectangle(cornerRadius: 99).stroke(MilepostLoungeTheme.border, lineWidth: 1))
                    .clipShape(Capsule())
            }
            .buttonStyle(.plain)

            Button {
                controller.triggerAutoSync()
            } label: {
                Image(systemName: "arrow.triangle.2.circlepath")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(MilepostLoungeTheme.emerald)
                    .padding(7)
                    .background(MilepostLoungeTheme.surface)
                    .clipShape(Circle())
            }
            .buttonStyle(.plain)

            Button {
                controller.openAccount()
            } label: {
                Image(systemName: "person.crop.circle.fill")
                    .font(.system(size: 20))
                    .foregroundStyle(MilepostLoungeTheme.gold)
            }
            .buttonStyle(.plain)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
        .background(MilepostLoungeTheme.obsidian)
    }

    private var bottomFloatingDock: some View {
        HStack(spacing: 4) {
            dockTab(id: "wallet", icon: "wallet.pass.fill", label: "Wallet") { controller.switchTab("wallet") }
            dockTab(id: "sync", icon: "link.badge.plus", label: "Sync Hub") { controller.switchTab("sync") }
            dockTab(id: "calculator", icon: "function", label: "Calc") { controller.switchTab("calculator") }
            dockTab(id: "cards", icon: "creditcard.fill", label: "Cards") { controller.switchTab("cards") }
            dockTab(id: "more", icon: "square.grid.2x2.fill", label: "More") { showMoreSheet = true }
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 8)
        .background(MilepostLoungeTheme.surface)
    }

    private func dockTab(id: String, icon: String, label: String, action: @escaping () -> Void) -> some View {
        let selected = controller.activeTab == id
        return Button(action: action) {
            VStack(spacing: 4) {
                Image(systemName: icon)
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundStyle(selected ? MilepostLoungeTheme.obsidian : MilepostLoungeTheme.slate)
                    .frame(width: 48, height: 28)
                    .background(selected ? MilepostLoungeTheme.gold : Color.clear)
                    .clipShape(Capsule())
                Text(label)
                    .font(.system(size: 10, weight: .bold))
                    .foregroundStyle(selected ? MilepostLoungeTheme.gold : MilepostLoungeTheme.slate)
            }
            .frame(maxWidth: .infinity)
        }
        .buttonStyle(.plain)
    }

    private var moreToolsSheet: some View {
        NavigationStack {
            List {
                Section("Rewards & Goals") {
                    Button("Trip Redemption Goals") {
                        showMoreSheet = false
                        controller.switchTab("goals")
                    }
                    Button("Check Auto-Sync Inbox Now") {
                        showMoreSheet = false
                        controller.triggerAutoSync()
                    }
                }
                Section("Security & Singapore PDPA") {
                    Toggle("Biometric Vault Lock (Face ID / Touch ID)", isOn: $biometricGate.biometricEnabled)
                    Button("Singapore PDPA Privacy & Data Governance") {
                        showMoreSheet = false
                        controller.switchTab("privacy")
                    }
                    Button("Help Center & Support") {
                        showMoreSheet = false
                        controller.switchTab("help")
                    }
                    Button("About Milepost · Chee Loong App Studios") {
                        showMoreSheet = false
                        controller.switchTab("about")
                    }
                }
            }
            .navigationTitle("Milepost Tools")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { showMoreSheet = false }
                }
            }
        }
        .preferredColorScheme(.dark)
    }

    private func lockdownView(message: String) -> some View {
        VStack(spacing: 14) {
            Image(systemName: "shield.lefthalf.filled.trianglebadge.exclamationmark")
                .font(.system(size: 44))
                .foregroundStyle(MilepostLoungeTheme.gold)
            Text("Protected by Aegis Command")
                .font(.title3.bold())
                .foregroundStyle(MilepostLoungeTheme.pearl)
            Text(message)
                .font(.subheadline)
                .foregroundStyle(MilepostLoungeTheme.slate)
                .multilineTextAlignment(.center)
                .padding(.horizontal, 28)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private var biometricOverlay: some View {
        VStack(spacing: 16) {
            Image(systemName: "faceid")
                .font(.system(size: 48))
                .foregroundStyle(MilepostLoungeTheme.gold)
            Text("Milepost Vault Locked")
                .font(.title3.bold())
                .foregroundStyle(MilepostLoungeTheme.pearl)
            if !biometricGate.statusNote.isEmpty {
                Text(biometricGate.statusNote)
                    .font(.caption)
                    .foregroundStyle(MilepostLoungeTheme.slate)
            }
            Button("Unlock with Biometrics") {
                biometricGate.authenticate()
            }
            .padding(.horizontal, 22)
            .padding(.vertical, 12)
            .background(MilepostLoungeTheme.gold)
            .foregroundStyle(MilepostLoungeTheme.obsidian)
            .fontWeight(.bold)
            .clipShape(Capsule())
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(MilepostLoungeTheme.obsidian.opacity(0.98))
        .onAppear { biometricGate.authenticate() }
    }
}
