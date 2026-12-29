// Milepost Native Android App — Unified Aviation Obsidian (#0A1016) & Champagne Gold (#D9A74A)
// Exact visual & navigation parity with Milepost Apple & Milepost HarmonyOS NEXT!
// Built-in security: CLCyberShield, FLAG_SECURE, network_security_config (TLS-only), BiometricPrompt,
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
import android.widget.LinearLayout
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

    // Exact Unified Mobile Design Tokens (identical across Apple, Android & HarmonyOS)
    private val colObsidian = Color.parseColor("#0A1016")
    private val colSurface = Color.parseColor("#131D27")
    private val colBorder = Color.parseColor("#223242")
    private val colGold = Color.parseColor("#D9A74A")
    private val colEmerald = Color.parseColor("#10B981")
    private val colPearl = Color.parseColor("#F3F6FA")
    private val colSlate = Color.parseColor("#95A6B8")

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
    private var webReady = false

    private fun dp(v: Int): Int =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // 1. Activate Chee Loong CyberShield ($0 Native Android Defense)
        CLCyberShield.protectActivityWindow(this, true) // FLAG_SECURE screenshot & screen-record lock
        CLCyberShield.initializeAsync(
            context = this,
            appKey = "milepost",
            ingestKey = "mrd_0PsqCbhPPT_jXMasSXmFrWSG",
            appVersion = "2.0.0"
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
        window.statusBarColor = colObsidian
        window.navigationBarColor = colSurface
        val ic = WindowCompat.getInsetsController(window, window.decorView)
        ic.isAppearanceLightStatusBars = false
        ic.isAppearanceLightNavigationBars = false

        buildUnifiedLoungeShell()
        setContentView(rootLayout)

        ViewCompat.setOnApplyWindowInsetsListener(rootLayout) { _, insets ->
            val top = insets.getInsets(WindowInsetsCompat.Type.statusBars() or WindowInsetsCompat.Type.displayCutout())
            val nav = insets.getInsets(WindowInsetsCompat.Type.navigationBars())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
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

    private fun buildUnifiedLoungeShell() {
        rootLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(colObsidian)
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        // 1. Unified Aviation Obsidian Top Bar
        topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(colObsidian)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        }

        val crest = TextView(this).apply {
            text = "MP"
            gravity = Gravity.CENTER
            setTextColor(colObsidian)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
            background = GradientDrawable().apply {
                cornerRadius = dp(10).toFloat()
                setColor(colGold)
            }
            layoutParams = LinearLayout.LayoutParams(dp(34), dp(34)).apply { marginEnd = dp(10) }
        }

        val brandCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        brandCol.addView(TextView(this).apply {
            text = "MILEPOST"
            setTextColor(colPearl)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            letterSpacing = 0.14f
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
        })
        brandCol.addView(TextView(this).apply {
            text = "● Aegis Protected · SG PDPA"
            setTextColor(colEmerald)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
        })

        countryChip = TextView(this).apply {
            text = activeCountry
            setTextColor(colGold)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            typeface = Typeface.MONOSPACE
            setPadding(dp(10), dp(5), dp(10), dp(5))
            background = GradientDrawable().apply {
                cornerRadius = dp(99).toFloat()
                setColor(colSurface)
                setStroke(dp(1), colBorder)
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { marginEnd = dp(8) }
            setOnClickListener { showCountryPicker() }
        }

        val syncBtn = TextView(this).apply {
            text = "SYNC"
            setTextColor(colEmerald)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
            setPadding(dp(10), dp(5), dp(10), dp(5))
            background = GradientDrawable().apply {
                cornerRadius = dp(99).toFloat()
                setColor(colSurface)
                setStroke(dp(1), colBorder)
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { marginEnd = dp(8) }
            setOnClickListener { evalHook("window.MilepostNativeHooks && window.MilepostNativeHooks.triggerAutoSyncNow();") }
        }

        val acctBtn = TextView(this).apply {
            text = "Account"
            setTextColor(colObsidian)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
            setPadding(dp(11), dp(6), dp(11), dp(6))
            background = GradientDrawable().apply {
                cornerRadius = dp(99).toFloat()
                setColor(colGold)
            }
            setOnClickListener { evalHook("window.MilepostNativeHooks && window.MilepostNativeHooks.openAuthModal('login');") }
        }

        topBar.addView(crest)
        topBar.addView(brandCol)
        topBar.addView(countryChip)
        topBar.addView(syncBtn)
        topBar.addView(acctBtn)
        rootLayout.addView(topBar)

        rootLayout.addView(View(this).apply {
            setBackgroundColor(colBorder)
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(1))
        })

        // 2. Embedded Full-Feature Milepost Aviation Lounge Engine
        val host = FrameLayout(this).apply {
            setBackgroundColor(colObsidian)
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f)
        }
        webView = WebView(this).apply {
            setBackgroundColor(colObsidian)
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

        // 3. Exact Same 5-Tab Bottom Dock (Wallet, Sync Hub, Calc, Cards, More)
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
            Triple("wallet", "W", "Wallet"),
            Triple("sync", "S", "Sync Hub"),
            Triple("calculator", "C", "Calc"),
            Triple("cards", "D", "Cards"),
            Triple("more", "M", "More")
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
                typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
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
            pair.first.background = if (selected) {
                GradientDrawable().apply {
                    cornerRadius = dp(99).toFloat()
                    setColor(colGold)
                }
            } else null
            pair.first.setTextColor(if (selected) colObsidian else colSlate)
            pair.second.setTextColor(if (selected) colGold else colSlate)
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
        val codes = arrayOf("SG", "AU", "US", "UK", "HK", "MY", "JP", "CA", "GLOBAL")
        val names = arrayOf(
            "SG · Singapore", "AU · Australia", "US · United States",
            "UK · United Kingdom", "HK · Hong Kong", "MY · Malaysia",
            "JP · Japan", "CA · Canada", "GLOBAL · Global"
        )
        MaterialAlertDialogBuilder(this)
            .setTitle("Select Milepost Region")
            .setItems(names) { _, which ->
                activeCountry = codes[which]
                countryChip.text = activeCountry
                evalHook("window.MilepostNativeHooks && window.MilepostNativeHooks.setCountry('${activeCountry.lowercase()}');")
            }
            .show()
    }

    private fun showMoreSheet() {
        val sheet = BottomSheetDialog(this)
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(colObsidian)
            setPadding(dp(20), dp(18), dp(20), dp(28))
        }
        fun addBtn(title: String, action: () -> Unit) {
            box.addView(TextView(this).apply {
                text = title
                setTextColor(colPearl)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                setPadding(dp(14), dp(13), dp(14), dp(13))
                background = GradientDrawable().apply {
                    cornerRadius = dp(12).toFloat()
                    setColor(colSurface)
                    setStroke(dp(1), colBorder)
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
        addBtn("Trip Redemption Goals") { switchTab("goals") }
        addBtn("Check Automated Sync Inbox Now") { evalHook("window.MilepostNativeHooks && window.MilepostNativeHooks.triggerAutoSyncNow();") }
        addBtn("Verify Biometric Security Lock") { promptBiometrics() }
        addBtn("Singapore PDPA Privacy & Data Governance") { switchTab("privacy") }
        addBtn("Help Center & Support") { switchTab("help") }
        addBtn("About Milepost · Chee Loong App Studios") { switchTab("about") }
        sheet.setContentView(box)
        sheet.show()
    }

    private fun promptBiometrics() {
        val executor = ContextCompat.getMainExecutor(this)
        val prompt = BiometricPrompt(this, executor, object : BiometricPrompt.AuthenticationCallback() {})
        val info = BiometricPrompt.PromptInfo.Builder()
            .setTitle("Milepost Biometric Vault")
            .setSubtitle("Protected by AndroidKeyStore & Chee Loong Aegis Command")
            .setNegativeButtonText("Close")
            .build()
        runCatching { prompt.authenticate(info) }
    }
}
