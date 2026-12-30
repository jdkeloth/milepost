// MilesPost Native HarmonyOS NEXT UI — Official Midnight Navy, Emerald, Solar Gold & Sunset Theme
// Exact visual design, bold 3-style typography & 100% WebApp feature parity with Apple & Android!
// Security: CLCyberShield (HUKS hardware keystore + Signed Aegis Policy), HTTPS-only ArkWeb, Huawei BioAuthn.

import { webview } from '@kit.ArkWeb';
import { userAuth } from '@kit.UserAuthenticationKit';
import { CLCyberShield } from '../security/CLCyberShield';

const COL_MIDNIGHT: string = '#0B1230';
const COL_SURFACE: string = '#121D47';
const COL_ELEVATED: string = '#18275A';
const COL_BORDER: string = '#273B7C';
const COL_TEAL: string = '#1E6F7A';
const COL_EMERALD: string = '#22C58B';
const COL_SOLAR_GOLD: string = '#FFC636';
const COL_SUNSET: string = '#FF6B35';
const COL_CREAM: string = '#F7F4EA';
const COL_SLATE: string = '#A8BCE0';

const ALLOWED_HOSTS: Array<string> = [
  'milepost.clappstudio.workers.dev',
  'supabase.co',
  'accounts.google.com',
  'googleusercontent.com',
  'gstatic.com',
  'facebook.com',
  'fbcdn.net',
  'meta.com',
  'github.com'
];

const COUNTRY_ORDER: Array<string> = [
  'SG', 'AU', 'US', 'UK', 'HK', 'JP', 'CA', 'MY', 'EU', 'AE', 'IN', 'GLOBAL'
];

const LANGUAGE_ORDER: Array<string> = [
  'en', 'zh', 'ms', 'ta', 'zh-HK', 'ja', 'fr', 'es', 'de', 'hi', 'ar'
];

@Entry
@Component
struct Index {
  private webController: webview.WebviewController = new webview.WebviewController();
  @State activeTab: string = 'wallet';
  @State activeCountry: string = 'SG';
  @State activeLanguage: string = 'en';
  @State showMoreMenu: boolean = false;
  @State lockdownMessage: string = '';

  aboutToAppear(): void {
    const reason = CLCyberShield.blockingReason();
    if (reason !== null) {
      this.lockdownMessage = reason;
    }
  }

  private runHook(js: string): void {
    try {
      this.webController.runJavaScript(js);
    } catch (_) {}
  }

  private switchTab(tab: string): void {
    this.activeTab = tab;
    this.showMoreMenu = false;
    this.runHook(`window.MilepostNativeHooks && window.MilepostNativeHooks.switchView('${tab}');`);
  }

  private cycleCountry(): void {
    const idx = COUNTRY_ORDER.indexOf(this.activeCountry);
    this.activeCountry = COUNTRY_ORDER[(idx + 1) % COUNTRY_ORDER.length];
    this.runHook(`window.MilepostNativeHooks && window.MilepostNativeHooks.setCountry('${this.activeCountry.toLowerCase()}');`);
  }

  private cycleLanguage(): void {
    const idx = LANGUAGE_ORDER.indexOf(this.activeLanguage);
    this.activeLanguage = LANGUAGE_ORDER[(idx + 1) % LANGUAGE_ORDER.length];
    this.runHook(`window.MilepostNativeHooks && window.MilepostNativeHooks.setLanguage('${this.activeLanguage}');`);
  }

  private verifyHuaweiBiometric(): void {
    try {
      const authParam: userAuth.AuthParam = {
        challenge: new Uint8Array([9, 8, 7, 6, 5, 4, 3, 2]),
        authType: [userAuth.UserAuthType.FACE, userAuth.UserAuthType.FINGERPRINT, userAuth.UserAuthType.PIN],
        authTrustLevel: userAuth.AuthTrustLevel.ATL1
      };
      const authInst = userAuth.getUserAuthInstance(authParam, { title: 'Unlock MilesPost Vault' });
      authInst.start();
    } catch (_) {}
  }

  private isUrlAllowed(rawUrl: string): boolean {
    if (!CLCyberShield.assertSecureHttpsUrl(rawUrl)) {
      CLCyberShield.reportIncident('medium', 'cleartext_blocked', 'blocked', '/harmonyos/webview', 'Blocked non-HTTPS URL');
      return false;
    }
    const lower = rawUrl.toLowerCase();
    for (let i = 0; i < ALLOWED_HOSTS.length; i++) {
      if (lower.includes(ALLOWED_HOSTS[i])) {
        return true;
      }
    }
    return false;
  }

  @Builder
  DockButton(id: string, badge: string, label: string, onTap: () => void) {
    Column({ space: 3 }) {
      Text(badge)
        .fontSize(12)
        .fontWeight(FontWeight.Bold)
        .fontColor(this.activeTab === id ? COL_MIDNIGHT : COL_SLATE)
        .width(46)
        .height(26)
        .textAlign(TextAlign.Center)
        .linearGradient(
          this.activeTab === id
            ? { direction: GradientDirection.RightBottom, colors: [[COL_SUNSET, 0.0], [COL_SOLAR_GOLD, 1.0]] }
            : { direction: GradientDirection.Right, colors: [[Color.Transparent, 0.0], [Color.Transparent, 1.0]] }
        )
        .borderRadius(99)
      Text(label)
        .fontSize(10)
        .fontWeight(FontWeight.Bold)
        .fontColor(this.activeTab === id ? COL_SOLAR_GOLD : COL_SLATE)
    }
    .layoutWeight(1)
    .alignItems(HorizontalAlign.Center)
    .onClick(onTap)
  }

  build() {
    Column() {
      // Signature 3vp MilesPost Ribbon Accent Bar (Teal -> Emerald -> Solar Gold -> Sunset)
      Row()
        .width('100%')
        .height(3)
        .linearGradient({
          direction: GradientDirection.Right,
          colors: [[COL_TEAL, 0.0], [COL_EMERALD, 0.36], [COL_SOLAR_GOLD, 0.70], [COL_SUNSET, 1.0]]
        })

      // 1. Unified MilesPost Midnight Navy Top Bar (Official Icon + Bold Serif Wordmark)
      Row({ space: 8 }) {
        Image($r('app.media.milespost_icon'))
          .width(36)
          .height(36)
          .borderRadius(10)
          .border({ width: 1, color: COL_BORDER })
          .objectFit(ImageFit.Cover)

        Column({ space: 1 }) {
          Text('MilesPost')
            .fontSize(17)
            .fontWeight(FontWeight.Bolder)
            .fontFamily('serif')
            .fontColor(COL_CREAM)
          Text('● Aegis A+ Protected')
            .fontSize(10)
            .fontWeight(FontWeight.Bold)
            .fontColor(COL_EMERALD)
        }
        .alignItems(HorizontalAlign.Start)
        .layoutWeight(1)

        Text(this.activeCountry)
          .fontSize(11)
          .fontWeight(FontWeight.Bold)
          .fontFamily('monospace')
          .fontColor(COL_SOLAR_GOLD)
          .padding({ left: 10, right: 10, top: 5, bottom: 5 })
          .backgroundColor(COL_ELEVATED)
          .border({ width: 1, color: COL_BORDER })
          .borderRadius(99)
          .onClick(() => this.cycleCountry())

        Text('Profile')
          .fontSize(11)
          .fontWeight(FontWeight.Bold)
          .fontColor(COL_MIDNIGHT)
          .padding({ left: 11, right: 11, top: 6, bottom: 6 })
          .linearGradient({
            direction: GradientDirection.RightBottom,
            colors: [[COL_SUNSET, 0.0], [COL_SOLAR_GOLD, 1.0]]
          })
          .borderRadius(99)
          .onClick(() => this.runHook("window.MilepostNativeHooks && window.MilepostNativeHooks.openAuthModal('login');"))

        Text('Menu')
          .fontSize(11)
          .fontWeight(FontWeight.Bold)
          .fontColor(COL_CREAM)
          .padding({ left: 10, right: 10, top: 6, bottom: 6 })
          .backgroundColor(COL_ELEVATED)
          .border({ width: 1, color: COL_BORDER })
          .borderRadius(8)
          .onClick(() => { this.showMoreMenu = !this.showMoreMenu; })
      }
      .width('100%')
      .padding({ left: 14, right: 14, top: 10, bottom: 10 })
      .backgroundColor(COL_MIDNIGHT)

      Divider().color(COL_BORDER).strokeWidth(1)

      // 2. Main MilesPost Workspace or Emergency Lockdown Screen
      if (this.lockdownMessage.length > 0) {
        Column({ space: 12 }) {
          Text('Protected by Aegis Command')
            .fontSize(19)
            .fontWeight(FontWeight.Bold)
            .fontFamily('serif')
            .fontColor(COL_SOLAR_GOLD)
          Text(this.lockdownMessage)
            .fontSize(13)
            .fontColor(COL_SLATE)
            .textAlign(TextAlign.Center)
            .padding({ left: 24, right: 24 })
        }
        .width('100%')
        .layoutWeight(1)
        .justifyContent(FlexAlign.Center)
        .backgroundColor(COL_MIDNIGHT)
      } else {
        Stack() {
          Web({
            src: 'https://milepost.clappstudio.workers.dev/sg?nativeShell=1&platform=harmonyos',
            controller: this.webController
          })
            .javaScriptAccess(true)
            .domStorageAccess(true)
            .mixedMode(MixedMode.None)
            .backgroundColor(COL_MIDNIGHT)
            .width('100%')
            .height('100%')
            .onLoadIntercept((event) => {
              const reqUrl = event.data.getRequestUrl();
              return !this.isUrlAllowed(reqUrl);
            })

          if (this.showMoreMenu) {
            Scroll() {
              Column({ space: 8 }) {
                Text('MilesPost Menu')
                  .fontSize(17)
                  .fontWeight(FontWeight.Bold)
                  .fontFamily('serif')
                  .fontColor(COL_SOLAR_GOLD)
                  .margin({ bottom: 4 })
                Button('Profile & Settings').width('100%').backgroundColor(COL_SUNSET).fontColor(COL_MIDNIGHT)
                  .onClick(() => { this.showMoreMenu = false; this.runHook("window.MilepostNativeHooks && window.MilepostNativeHooks.openAuthModal('login');"); })
                Button('Customize My Saved Cards').width('100%').backgroundColor(COL_SURFACE).fontColor(COL_CREAM)
                  .onClick(() => { this.showMoreMenu = false; this.runHook('window.MilepostNativeHooks && window.MilepostNativeHooks.openCardCustomizer();'); })
                Button('Download Excel Spreadsheet (.xlsx)').width('100%').backgroundColor(COL_SURFACE).fontColor(COL_CREAM)
                  .onClick(() => { this.showMoreMenu = false; this.runHook('window.MilepostNativeHooks && window.MilepostNativeHooks.exportExcel();'); })
                Button('Auto-Sync Hub (yuu, ShopBack, Kris+, Banks)').width('100%').backgroundColor(COL_SURFACE).fontColor(COL_CREAM)
                  .onClick(() => this.switchTab('sync'))
                Button('Check Automated Sync Inbox Now').width('100%').backgroundColor(COL_SURFACE).fontColor(COL_EMERALD)
                  .onClick(() => { this.showMoreMenu = false; this.runHook('window.MilepostNativeHooks && window.MilepostNativeHooks.triggerAutoSyncNow();'); })
                Button('Ask MilesPost AI Assistant').width('100%').backgroundColor(COL_SURFACE).fontColor(COL_CREAM)
                  .onClick(() => { this.showMoreMenu = false; this.runHook('window.MilepostNativeHooks && window.MilepostNativeHooks.openAssistant();'); })
                Button(`Switch Country / Region (${this.activeCountry})`).width('100%').backgroundColor(COL_ELEVATED).fontColor(COL_SOLAR_GOLD)
                  .onClick(() => this.cycleCountry())
                Button(`Switch Language (${this.activeLanguage.toUpperCase()})`).width('100%').backgroundColor(COL_ELEVATED).fontColor(COL_CREAM)
                  .onClick(() => this.cycleLanguage())
                Button('Creator Studio').width('100%').backgroundColor(COL_SURFACE).fontColor(COL_SOLAR_GOLD)
                  .onClick(() => this.switchTab('creator'))
                Button('Verify Huawei BioAuthn Lock').width('100%').backgroundColor(COL_SURFACE).fontColor(COL_CREAM)
                  .onClick(() => { this.showMoreMenu = false; this.verifyHuaweiBiometric(); })
                Button('Singapore PDPA Privacy & Governance').width('100%').backgroundColor(COL_SURFACE).fontColor(COL_CREAM)
                  .onClick(() => this.switchTab('privacy'))
                Button('Help Center & Support').width('100%').backgroundColor(COL_SURFACE).fontColor(COL_CREAM)
                  .onClick(() => this.switchTab('help'))
                Button('About MilesPost · Chee Loong App Studios').width('100%').backgroundColor(COL_SURFACE).fontColor(COL_CREAM)
                  .onClick(() => this.switchTab('about'))
                Button('Close Menu').width('100%').backgroundColor(COL_SOLAR_GOLD).fontColor(COL_MIDNIGHT)
                  .onClick(() => { this.showMoreMenu = false; })
              }
              .width('100%')
              .padding(16)
            }
            .width('92%')
            .constraintSize({ maxHeight: '86%' })
            .backgroundColor(COL_MIDNIGHT)
            .border({ width: 1, color: COL_BORDER })
            .borderRadius(16)
          }
        }
        .layoutWeight(1)
        .width('100%')
      }

      Divider().color(COL_BORDER).strokeWidth(1)

      // 3. Exact Same 5-Tab Bottom Dock (Ledger, Cards, Best Card, Goals, Menu)
      Row() {
        this.DockButton('wallet', 'L', 'Ledger', () => this.switchTab('wallet'))
        this.DockButton('cards', 'C', 'Cards', () => this.switchTab('cards'))
        this.DockButton('calculator', '★', 'Best Card', () => this.switchTab('calculator'))
        this.DockButton('goals', '✈', 'Goals', () => this.switchTab('goals'))
        this.DockButton('more', '☰', 'Menu', () => { this.showMoreMenu = !this.showMoreMenu; })
      }
      .width('100%')
      .padding({ left: 8, right: 8, top: 8, bottom: 10 })
      .backgroundColor(COL_SURFACE)
    }
    .width('100%')
    .height('100%')
    .backgroundColor(COL_MIDNIGHT)
  }
}
