// Milepost Unified Native Mobile UI — Aviation Obsidian (#0A1016) & Champagne Gold (#D9A74A)
// Exact previous Aviation Obsidian aesthetic with 100% WebApp feature parity across Apple, Android & HarmonyOS NEXT!

import SwiftUI

public enum MilepostLoungeTheme {
    public static let midnight = Color(red: 10/255, green: 16/255, blue: 22/255)      // #0A1016
    public static let surface = Color(red: 19/255, green: 29/255, blue: 39/255)       // #131D27
    public static let elevated = Color(red: 22/255, green: 35/255, blue: 48/255)      // #162330
    public static let border = Color(red: 40/255, green: 58/255, blue: 78/255)        // #283A4E
    public static let emerald = Color(red: 16/255, green: 185/255, blue: 129/255)     // #10B981
    public static let solarGold = Color(red: 217/255, green: 167/255, blue: 74/255)   // #D9A74A
    public static let sunset = Color(red: 217/255, green: 167/255, blue: 74/255)      // #D9A74A
    public static let teal = Color(red: 217/255, green: 167/255, blue: 74/255)        // #D9A74A
    public static let cream = Color(red: 248/255, green: 250/255, blue: 252/255)      // #F8FAFC
    public static let slate = Color(red: 199/255, green: 213/255, blue: 228/255)      // #C7D5E4

    public static var ctaGradient: LinearGradient {
        LinearGradient(
            colors: [
                Color(red: 226/255, green: 180/255, blue: 90/255),
                Color(red: 196/255, green: 142/255, blue: 50/255)
            ],
            startPoint: .topLeading,
            endPoint: .bottomTrailing
        )
    }
}

public struct MilepostNativeShellView: View {
    @ObservedObject var controller: MilepostWebController
    @ObservedObject var biometricGate: MilepostBiometricGate
    @State private var showMoreSheet = false
    @State private var showCountryPicker = false
    @State private var showLanguagePicker = false

    private let countries = [
        ("SG", "Singapore (SGD)"),
        ("AU", "Australia (AUD)"),
        ("US", "United States (USD)"),
        ("UK", "United Kingdom (GBP)"),
        ("HK", "Hong Kong (HKD)"),
        ("JP", "Japan (JPY)"),
        ("CA", "Canada (CAD)"),
        ("MY", "Malaysia (MYR)"),
        ("EU", "Europe (EUR)"),
        ("AE", "UAE & Gulf (AED)"),
        ("IN", "India (INR)"),
        ("GLOBAL", "Global (USD)")
    ]

    private let languages = [
        ("en", "English"),
        ("zh", "中文 (Simplified)"),
        ("zh-HK", "繁體中文"),
        ("ms", "Bahasa Melayu"),
        ("ta", "தமிழ்"),
        ("ja", "日本語"),
        ("fr", "Français"),
        ("es", "Español"),
        ("de", "Deutsch"),
        ("hi", "हिन्दी"),
        ("ar", "العربية")
    ]

    public var body: some View {
        ZStack {
            MilepostLoungeTheme.midnight.ignoresSafeArea()

            VStack(spacing: 0) {
                topAviationBar
                Divider().background(MilepostLoungeTheme.border)

                if let lockdown = controller.lockdownBanner {
                    lockdownView(message: lockdown)
                } else {
                    ZStack {
                        MilepostPlatformWebView(webView: controller.webView)
                        if controller.isLoading {
                            ProgressView("Loading MilesPost…")
                                .tint(MilepostLoungeTheme.solarGold)
                                .foregroundStyle(MilepostLoungeTheme.cream)
                                .padding(20)
                                .background(MilepostLoungeTheme.surface)
                                .overlay(
                                    RoundedRectangle(cornerRadius: 14)
                                        .stroke(MilepostLoungeTheme.border, lineWidth: 1)
                                )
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
        .confirmationDialog("Select Country / Region", isPresented: $showCountryPicker) {
            ForEach(countries, id: \.0) { code, label in
                Button("\(code) · \(label)") {
                    controller.setCountry(code)
                }
            }
            Button("Cancel", role: .cancel) {}
        }
        .confirmationDialog("Select Language", isPresented: $showLanguagePicker) {
            ForEach(languages, id: \.0) { code, label in
                Button(label) {
                    controller.setLanguage(code)
                }
            }
            Button("Cancel", role: .cancel) {}
        }
    }

    @ViewBuilder
    private var milespostIconView: some View {
        Group {
            #if os(macOS)
            if let url = Bundle.main.url(forResource: "milespost-icon", withExtension: "png"),
               let nsImg = NSImage(contentsOf: url) {
                Image(nsImage: nsImg)
                    .resizable()
                    .scaledToFill()
            } else {
                milespostIconFallback
            }
            #else
            if let url = Bundle.main.url(forResource: "milespost-icon", withExtension: "png"),
               let uiImg = UIImage(contentsOfFile: url.path) {
                Image(uiImage: uiImg)
                    .resizable()
                    .scaledToFill()
            } else {
                milespostIconFallback
            }
            #endif
        }
        .frame(width: 36, height: 36)
        .clipShape(RoundedRectangle(cornerRadius: 10))
        .overlay(
            RoundedRectangle(cornerRadius: 10)
                .stroke(MilepostLoungeTheme.border, lineWidth: 1)
        )
    }

    private var milespostIconFallback: some View {
        ZStack {
            RoundedRectangle(cornerRadius: 10)
                .fill(MilepostLoungeTheme.ctaGradient)
            Image(systemName: "airplane.departure")
                .font(.system(size: 16, weight: .bold))
                .foregroundStyle(MilepostLoungeTheme.midnight)
        }
    }

    private var topAviationBar: some View {
        HStack(spacing: 10) {
            milespostIconView

            VStack(alignment: .leading, spacing: 1) {
                Text("MILEPOST")
                    .font(.system(size: 16, weight: .bold, design: .serif))
                    .tracking(1.4)
                    .foregroundStyle(MilepostLoungeTheme.cream)
                HStack(spacing: 5) {
                    Circle().fill(MilepostLoungeTheme.emerald).frame(width: 6, height: 6)
                    Text("Aegis A+ Protected")
                        .font(.system(size: 10, weight: .semibold))
                        .foregroundStyle(MilepostLoungeTheme.slate)
                }
            }

            Spacer()

            Button {
                showCountryPicker = true
            } label: {
                Text(controller.activeCountry)
                    .font(.system(size: 11, weight: .bold, design: .monospaced))
                    .foregroundStyle(MilepostLoungeTheme.solarGold)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(MilepostLoungeTheme.elevated)
                    .overlay(Capsule().stroke(MilepostLoungeTheme.border, lineWidth: 1))
                    .clipShape(Capsule())
            }
            .buttonStyle(.plain)

            Button {
                controller.openAccount()
            } label: {
                Image(systemName: "person.crop.circle.fill")
                    .font(.system(size: 22))
                    .foregroundStyle(MilepostLoungeTheme.sunset)
            }
            .buttonStyle(.plain)

            Button {
                showMoreSheet = true
            } label: {
                Image(systemName: "line.3.horizontal")
                    .font(.system(size: 15, weight: .bold))
                    .foregroundStyle(MilepostLoungeTheme.cream)
                    .padding(7)
                    .background(MilepostLoungeTheme.elevated)
                    .overlay(RoundedRectangle(cornerRadius: 8).stroke(MilepostLoungeTheme.border, lineWidth: 1))
                    .clipShape(RoundedRectangle(cornerRadius: 8))
            }
            .buttonStyle(.plain)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
        .background(MilepostLoungeTheme.midnight)
    }

    private var bottomFloatingDock: some View {
        HStack(spacing: 4) {
            dockTab(id: "wallet", icon: "wallet.pass.fill", label: "Ledger") { controller.switchTab("wallet") }
            dockTab(id: "cards", icon: "creditcard.fill", label: "Cards") { controller.switchTab("cards") }
            dockTab(id: "calculator", icon: "award.fill", label: "Best Card") { controller.switchTab("calculator") }
            dockTab(id: "goals", icon: "airplane.circle.fill", label: "Goals") { controller.switchTab("goals") }
            dockTab(id: "more", icon: "square.grid.2x2.fill", label: "Menu") { showMoreSheet = true }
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
                    .font(.system(size: 15, weight: .bold))
                    .foregroundStyle(selected ? MilepostLoungeTheme.midnight : MilepostLoungeTheme.slate)
                    .frame(width: 48, height: 28)
                    .background(
                        Group {
                            if selected {
                                MilepostLoungeTheme.ctaGradient
                            } else {
                                Color.clear
                            }
                        }
                    )
                    .clipShape(Capsule())
                Text(label)
                    .font(.system(size: 10, weight: .bold))
                    .foregroundStyle(selected ? MilepostLoungeTheme.solarGold : MilepostLoungeTheme.slate)
            }
            .frame(maxWidth: .infinity)
        }
        .buttonStyle(.plain)
    }

    private var moreToolsSheet: some View {
        NavigationStack {
            List {
                Section("Profile, Export & Cards") {
                    Button("Profile & Settings") {
                        showMoreSheet = false
                        controller.openAccount()
                    }
                    Button("Customize My Saved Cards") {
                        showMoreSheet = false
                        controller.openCardCustomizer()
                    }
                    Button("Download Excel Spreadsheet (.xlsx)") {
                        showMoreSheet = false
                        controller.exportExcel()
                    }
                }
                Section("Rewards, Sync & AI") {
                    Button("Auto-Sync Hub (yuu, ShopBack, Kris+, Banks)") {
                        showMoreSheet = false
                        controller.switchTab("sync")
                    }
                    Button("Check Automated Sync Inbox Now") {
                        showMoreSheet = false
                        controller.triggerAutoSync()
                    }
                    Button("Ask MilesPost AI Assistant") {
                        showMoreSheet = false
                        controller.openAssistant()
                    }
                    Button("Trip Redemption Goals") {
                        showMoreSheet = false
                        controller.switchTab("goals")
                    }
                }
                Section("Region & Language") {
                    Button("Country / Region (\(controller.activeCountry))") {
                        showMoreSheet = false
                        showCountryPicker = true
                    }
                    Button("Language (\(controller.activeLanguage.uppercased()))") {
                        showMoreSheet = false
                        showLanguagePicker = true
                    }
                }
                Section("Security, Support & Studio") {
                    Toggle("Biometric Vault Lock (Face ID / Touch ID)", isOn: $biometricGate.biometricEnabled)
                    Button("Creator Studio") {
                        showMoreSheet = false
                        controller.switchTab("creator")
                    }
                    Button("Singapore PDPA Privacy & Governance") {
                        showMoreSheet = false
                        controller.switchTab("privacy")
                    }
                    Button("Help Center & Support") {
                        showMoreSheet = false
                        controller.switchTab("help")
                    }
                    Button("About MilesPost · Chee Loong App Studios") {
                        showMoreSheet = false
                        controller.switchTab("about")
                    }
                }
            }
            .navigationTitle("MilesPost Menu")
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
                .foregroundStyle(MilepostLoungeTheme.solarGold)
            Text("Protected by Aegis Command")
                .font(.system(size: 20, weight: .bold, design: .serif))
                .foregroundStyle(MilepostLoungeTheme.cream)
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
            milespostIconView
                .scaleEffect(1.6)
                .padding(.bottom, 8)
            Text("MilesPost Vault Locked")
                .font(.system(size: 22, weight: .bold, design: .serif))
                .foregroundStyle(MilepostLoungeTheme.cream)
            if !biometricGate.statusNote.isEmpty {
                Text(biometricGate.statusNote)
                    .font(.caption)
                    .foregroundStyle(MilepostLoungeTheme.slate)
            }
            Button("Unlock with Biometrics") {
                biometricGate.authenticate()
            }
            .padding(.horizontal, 24)
            .padding(.vertical, 12)
            .background(MilepostLoungeTheme.ctaGradient)
            .foregroundStyle(MilepostLoungeTheme.midnight)
            .fontWeight(.bold)
            .clipShape(Capsule())
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(MilepostLoungeTheme.midnight.opacity(0.98))
        .onAppear { biometricGate.authenticate() }
    }
}
