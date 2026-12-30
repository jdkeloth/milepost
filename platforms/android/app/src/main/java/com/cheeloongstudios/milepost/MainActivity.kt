// MilesPost Native Android App — Official Midnight Navy, Emerald, Solar Gold & Sunset Theme
// Exact visual design, bold 3-style typography & 100% WebApp feature parity with Apple & HarmonyOS NEXT!
// Built-in A+ security: CLCyberShield, FLAG_SECURE, network_security_config (TLS-only), BiometricPrompt,
// HTTPS host allowlist, and Aegis Command Emergency Lockdown handling.

package com.cheeloongstudios.milepost

import android.annotation.SuppressLint
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.dialog.MaterialAlertDialogBuilder

class MainActivity : AppCompatActivity() {

    // Exact Unified MilesPost Theme Tokens (Identical across WebApp, Apple, Android & HarmonyOS)
    private val colMidnight = Color.parseColor("#0B1230")
    private val colSurface = Color.parseColor("#121D47")
    private val colElevated = Color.parseColor("#18275A")
    private val colBorder = Color.parseColor("#273B7C")
    private val colTeal = Color.parseColor("#1E6F7A")
    private val colEmerald = Color.parseColor("#22C58B")
    private val colSolarGold = Color.parseColor("#FFC636")
    private val colSunset = Color.parseColor("#FF6B35")
    private val colCream = Color.parseColor("#F7F4EA")
    private val colSlate = Color.parseColor("#A8BCE0")

    private val allowedHostSuffixes = listOf(
        "milepost.clappstudio.workers.dev",
        "supabase.co",
        "accounts.google.com",
        "googleusercontent.com",
        "gstatic.com",
        "facebook.com",
        "fbcdn.net",
        "meta.com",
        "github.com"
    )

    private lateinit var rootLayout: LinearLayout
    private lateinit var topBar: LinearLayout
    private lateinit var countryChip: TextView
    private lateinit var webView: WebView
    private lateinit var bottomDock: LinearLayout
    private val tabPills = mutableMapOf<String, Pair<TextView, TextView>>()

    private var activeTab = "wallet"
    private var activeCountry = "SG"
    private var activeLanguage = "en"
    private var webReady = false

    private fun dp(v: Int): Int =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

    private fun ctaGradientDrawable(radiusDp: Float = 99f): GradientDrawable =
        GradientDrawable(
            GradientDrawable.Orientation.TL_BR,
            intArrayOf(colSunset, colSolarGold)
        ).apply { cornerRadius = dp(radiusDp.toInt()).toFloat() }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // 1. Activate Chee Loong CyberShield ($0 Native Android A+ Defense)
        CLCyberShield.protectActivityWindow(this, true) // FLAG_SECURE screenshot & screen-record lock
        CLCyberShield.initializeAsync(
            context = this,
            appKey = "milepost",
            ingestKey = "mrd_0PsqCbhPPT_jXMasSXmFrWSG",
            appVersion = "2.1.0"
        ) { policy ->
            val reason = CLCyberShield.blockingReason()
            if (policy?.lockdownEnabled == true && !reason.isNullOrBlank()) {
                runOnUiThread {
                    MaterialAlertDialogBuilder(this)
                        .setTitle("Protected by Aegis Command")
                        .setMessage(reason)
                        .setCancelable(false)
                        .setPositiveButton("Close") { _, _ -> finish() }
                        .show()
                }
            }
        }

        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.statusBarColor = colMidnight
        window.navigationBarColor = colSurface
        val ic = WindowCompat.getInsetsController(window, window.decorView)
        ic.isAppearanceLightStatusBars = false
        ic.isAppearanceLightNavigationBars = false

        buildUnifiedMilesPostShell()
        setContentView(rootLayout)

        ViewCompat.setOnApplyWindowInsetsListener(rootLayout) { _, insets ->
            val top = insets.getInsets(WindowInsetsCompat.Type.statusBars() or WindowInsetsCompat.Type.displayCutout())
            val nav = insets.getInsets(WindowInsetsCompat.Type.navigationBars())
            topBar.setPadding(top.left + dp(14), top.top + dp(10), top.right + dp(14), dp(10))
            val imeVisible = insets.isVisible(WindowInsetsCompat.Type.ime())
            bottomDock.visibility = if (imeVisible) View.GONE else View.VISIBLE
            bottomDock.setPadding(nav.left + dp(8), dp(8), nav.right + dp(8), nav.bottom + dp(8))
            insets
        }
        ViewCompat.requestApplyInsets(rootLayout)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            cacheMode = WebSettings.LOAD_DEFAULT
        }
        webView.webChromeClient = WebChromeClient()
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val uri = request.url
                if (!uri.scheme.equals("https", ignoreCase = true)) {
                    CLCyberShield.reportIncidentAsync(
                        severity = "medium",
                        threatType = "cleartext_blocked",
                        actionTaken = "blocked",
                        routePath = "/android/webview",
                        evidence = "Blocked non-HTTPS scheme: ${uri.scheme}"
                    )
                    return true
                }
                val host = (uri.host ?: "").lowercase()
                val allowed = allowedHostSuffixes.any { host == it || host.endsWith(".$it") }
                return !allowed
            }

            override fun onPageFinished(view: WebView, url: String?) {
                super.onPageFinished(view, url)
                webReady = true
            }
        }

        webView.loadUrl("https://milepost.clappstudio.workers.dev/sg?nativeShell=1&platform=android")

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (activeTab != "wallet") switchTab("wallet")
                else if (webView.canGoBack()) webView.goBack()
                else finish()
            }
        })
    }

    private fun buildUnifiedMilesPostShell() {
        rootLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(colMidnight)
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        // Signature 3dp MilesPost Ribbon Accent Bar (Teal -> Emerald -> Solar Gold -> Sunset)
        rootLayout.addView(View(this).apply {
            background = GradientDrawable(
                GradientDrawable.Orientation.LEFT_RIGHT,
                intArrayOf(colTeal, colEmerald, colSolarGold, colSunset)
            )
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(3))
        })

        // 1. Unified MilesPost Midnight Navy Top Bar (Official Icon + Bold Serif Wordmark)
        topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(colMidnight)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        }

        val iconView = ImageView(this).apply {
            setImageResource(R.drawable.milespost_icon)
            scaleType = ImageView.ScaleType.CENTER_CROP
            clipToOutline = true
            background = GradientDrawable().apply {
                cornerRadius = dp(10).toFloat()
                setStroke(dp(1), colBorder)
            }
            layoutParams = LinearLayout.LayoutParams(dp(36), dp(36)).apply { marginEnd = dp(10) }
        }

        val brandCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        brandCol.addView(TextView(this).apply {
            text = "MilesPost"
            setTextColor(colCream)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
            typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
        })
        brandCol.addView(TextView(this).apply {
            text = "● Aegis A+ Protected"
            setTextColor(colEmerald)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
        })

        countryChip = TextView(this).apply {
            text = activeCountry
            setTextColor(colSolarGold)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
            setPadding(dp(10), dp(5), dp(10), dp(5))
            background = GradientDrawable().apply {
                cornerRadius = dp(99).toFloat()
                setColor(colElevated)
                setStroke(dp(1), colBorder)
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { marginEnd = dp(8) }
            setOnClickListener { showCountryPicker() }
        }

        val acctBtn = TextView(this).apply {
            text = "Profile"
            setTextColor(colMidnight)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
            setPadding(dp(11), dp(6), dp(11), dp(6))
            background = ctaGradientDrawable(99f)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { marginEnd = dp(8) }
            setOnClickListener { evalHook("window.MilepostNativeHooks && window.MilepostNativeHooks.openAuthModal('login');") }
        }

        val menuBtn = TextView(this).apply {
            text = "Menu"
            setTextColor(colCream)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
            setPadding(dp(10), dp(6), dp(10), dp(6))
            background = GradientDrawable().apply {
                cornerRadius = dp(8).toFloat()
                setColor(colElevated)
                setStroke(dp(1), colBorder)
            }
            setOnClickListener { showMoreSheet() }
        }

        topBar.addView(iconView)
        topBar.addView(brandCol)
        topBar.addView(countryChip)
        topBar.addView(acctBtn)
        topBar.addView(menuBtn)
        rootLayout.addView(topBar)

        rootLayout.addView(View(this).apply {
            setBackgroundColor(colBorder)
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(1))
        })

        // 2. Embedded Full-Feature MilesPost Engine
        val host = FrameLayout(this).apply {
            setBackgroundColor(colMidnight)
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f)
        }
        webView = WebView(this).apply {
            setBackgroundColor(colMidnight)
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }
        host.addView(webView)
        rootLayout.addView(host)

        rootLayout.addView(View(this).apply {
            setBackgroundColor(colBorder)
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(1))
        })

        // 3. Exact Same 5-Tab Bottom Dock (Ledger, Cards, Best Card, Goals, Menu)
        bottomDock = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            setBackgroundColor(colSurface)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        }

        val tabs = listOf(
            Triple("wallet", "L", "Ledger"),
            Triple("cards", "C", "Cards"),
            Triple("calculator", "★", "Best Card"),
            Triple("goals", "✈", "Goals"),
            Triple("more", "☰", "Menu")
        )

        for ((id, glyph, title) in tabs) {
            val col = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                setOnClickListener {
                    if (id == "more") showMoreSheet() else switchTab(id)
                }
            }
            val pill = TextView(this).apply {
                text = glyph
                gravity = Gravity.CENTER
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                typeface = Typeface.create("sans-serif", Typeface.BOLD)
                layoutParams = LinearLayout.LayoutParams(dp(48), dp(26))
            }
            val label = TextView(this).apply {
                text = title
                gravity = Gravity.CENTER
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
                typeface = Typeface.create("sans-serif", Typeface.BOLD)
                setPadding(0, dp(3), 0, 0)
            }
            col.addView(pill)
            col.addView(label)
            bottomDock.addView(col)
            tabPills[id] = Pair(pill, label)
        }

        rootLayout.addView(bottomDock)
        refreshDockSelection()
    }

    private fun refreshDockSelection() {
        for ((id, pair) in tabPills) {
            val selected = id == activeTab
            pair.first.background = if (selected) ctaGradientDrawable(99f) else null
            pair.first.setTextColor(if (selected) colMidnight else colSlate)
            pair.second.setTextColor(if (selected) colSolarGold else colSlate)
        }
    }

    private fun switchTab(id: String) {
        activeTab = id
        refreshDockSelection()
        evalHook("window.MilepostNativeHooks && window.MilepostNativeHooks.switchView('$id');")
    }

    private fun evalHook(js: String) {
        if (webReady) webView.evaluateJavascript(js, null)
    }

    private fun showCountryPicker() {
        val codes = arrayOf("SG", "AU", "US", "UK", "HK", "JP", "CA", "MY", "EU", "AE", "IN", "GLOBAL")
        val names = arrayOf(
            "SG · Singapore (SGD)", "AU · Australia (AUD)", "US · United States (USD)",
            "UK · United Kingdom (GBP)", "HK · Hong Kong (HKD)", "JP · Japan (JPY)",
            "CA · Canada (CAD)", "MY · Malaysia (MYR)", "EU · Europe (EUR)",
            "AE · UAE & Gulf (AED)", "IN · India (INR)", "GLOBAL · Global (USD)"
        )
        MaterialAlertDialogBuilder(this)
            .setTitle("Select Country / Region")
            .setItems(names) { _, which ->
                activeCountry = codes[which]
                countryChip.text = activeCountry
                evalHook("window.MilepostNativeHooks && window.MilepostNativeHooks.setCountry('${activeCountry.lowercase()}');")
            }
            .show()
    }

    private fun showLanguagePicker() {
        val codes = arrayOf("en", "zh", "zh-HK", "ms", "ta", "ja", "fr", "es", "de", "hi", "ar")
        val names = arrayOf(
            "English", "中文 (Simplified)", "繁體中文", "Bahasa Melayu", "தமிழ்",
            "日本語", "Français", "Español", "Deutsch", "हिन्दी", "العربية"
        )
        MaterialAlertDialogBuilder(this)
            .setTitle("Select Language")
            .setItems(names) { _, which ->
                activeLanguage = codes[which]
                evalHook("window.MilepostNativeHooks && window.MilepostNativeHooks.setLanguage('$activeLanguage');")
            }
            .show()
    }

    private fun showMoreSheet() {
        val sheet = BottomSheetDialog(this)
        val scroll = ScrollView(this)
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(colMidnight)
            setPadding(dp(20), dp(18), dp(20), dp(28))
        }
        box.addView(TextView(this).apply {
            text = "MilesPost Menu"
            setTextColor(colSolarGold)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
            typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
            setPadding(0, 0, 0, dp(12))
        })
        fun addBtn(title: String, accent: Boolean = false, action: () -> Unit) {
            box.addView(TextView(this).apply {
                text = title
                setTextColor(if (accent) colMidnight else colCream)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                typeface = Typeface.create("sans-serif", Typeface.BOLD)
                setPadding(dp(14), dp(13), dp(14), dp(13))
                background = if (accent) {
                    ctaGradientDrawable(12f)
                } else {
                    GradientDrawable().apply {
                        cornerRadius = dp(12).toFloat()
                        setColor(colSurface)
                        setStroke(dp(1), colBorder)
                    }
                }
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = dp(8) }
                setOnClickListener {
                    sheet.dismiss()
                    action()
                }
            })
        }
        addBtn("Profile & Settings", accent = true) { evalHook("window.MilepostNativeHooks && window.MilepostNativeHooks.openAuthModal('login');") }
        addBtn("Customize My Saved Cards") { evalHook("window.MilepostNativeHooks && window.MilepostNativeHooks.openCardCustomizer();") }
        addBtn("Download Excel Spreadsheet (.xlsx)") { evalHook("window.MilepostNativeHooks && window.MilepostNativeHooks.exportExcel();") }
        addBtn("Auto-Sync Hub (yuu, ShopBack, Kris+, Banks)") { switchTab("sync") }
        addBtn("Check Automated Sync Inbox Now") { evalHook("window.MilepostNativeHooks && window.MilepostNativeHooks.triggerAutoSyncNow();") }
        addBtn("Ask MilesPost AI Assistant") { evalHook("window.MilepostNativeHooks && window.MilepostNativeHooks.openAssistant();") }
        addBtn("Country / Region ($activeCountry)") { showCountryPicker() }
        addBtn("Language (${activeLanguage.uppercase()})") { showLanguagePicker() }
        addBtn("Creator Studio") { switchTab("creator") }
        addBtn("Verify Biometric Security Lock") { promptBiometrics() }
        addBtn("Singapore PDPA Privacy & Data Governance") { switchTab("privacy") }
        addBtn("Help Center & Support") { switchTab("help") }
        addBtn("About MilesPost · Chee Loong App Studios") { switchTab("about") }
        scroll.addView(box)
        sheet.setContentView(scroll)
        sheet.show()
    }

    private fun promptBiometrics() {
        val executor = ContextCompat.getMainExecutor(this)
        val prompt = BiometricPrompt(this, executor, object : BiometricPrompt.AuthenticationCallback() {})
        val info = BiometricPrompt.PromptInfo.Builder()
            .setTitle("MilesPost Biometric Vault")
            .setSubtitle("Protected by AndroidKeyStore & Chee Loong Aegis Command")
            .setNegativeButtonText("Close")
            .build()
        runCatching { prompt.authenticate(info) }
    }
}
