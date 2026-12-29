// Milepost Native HarmonyOS NEXT UI — Unified Aviation Obsidian (#0A1016) & Champagne Gold (#D9A74A)
// Exact visual & navigation parity with Milepost Apple & Milepost Android!
// Security: CLCyberShield (HUKS hardware keystore + Signed Aegis Policy), HTTPS-only ArkWeb, Huawei BioAuthn.

import { webview } from '@kit.ArkWeb';
import { userAuth } from '@kit.UserAuthenticationKit';
import { CLCyberShield } from '../security/CLCyberShield';

const COL_OBSIDIAN: string = '#0A1016';
const COL_SURFACE: string = '#131D27';
const COL_BORDER: string = '#223242';
const COL_GOLD: string = '#D9A74A';
const COL_EMERALD: string = '#10B981';
const COL_PEARL: string = '#F3F6FA';
const COL_SLATE: string = '#95A6B8';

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

@Entry
@Component
struct Index {
  private webController: webview.WebviewController = new webview.WebviewController();
  @State activeTab: string = 'wallet';
  @State activeCountry: string = 'SG';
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
    const order: Array<string> = ['SG', 'AU', 'US', 'UK', 'HK', 'MY', 'JP', 'CA', 'GLOBAL'];
    const idx = order.indexOf(this.activeCountry);
    this.activeCountry = order[(idx + 1) % order.length];
    this.runHook(`window.MilepostNativeHooks && window.MilepostNativeHooks.setCountry('${this.activeCountry.toLowerCase()}');`);
  }

  private verifyHuaweiBiometric(): void {
    try {
      const authParam: userAuth.AuthParam = {
        challenge: new Uint8Array([9, 8, 7, 6, 5, 4, 3, 2]),
        authType: [userAuth.UserAuthType.FACE, userAuth.UserAuthType.FINGERPRINT, userAuth.UserAuthType.PIN],
        authTrustLevel: userAuth.AuthTrustLevel.ATL1
      };
      const authInst = userAuth.getUserAuthInstance(authParam, { title: 'Unlock Milepost Vault' });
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
        .fontColor(this.activeTab === id ? COL_OBSIDIAN : COL_SLATE)
        .width(46)
        .height(26)
        .textAlign(TextAlign.Center)
        .backgroundColor(this.activeTab === id ? COL_GOLD : Color.Transparent)
        .borderRadius(99)
      Text(label)
        .fontSize(10)
        .fontWeight(FontWeight.Bold)
        .fontColor(this.activeTab === id ? COL_GOLD : COL_SLATE)
    }
    .layoutWeight(1)
    .alignItems(HorizontalAlign.Center)
    .onClick(onTap)
  }

  build() {
    Column() {
      // 1. Unified Aviation Obsidian Top Bar (Identical to Apple & Android)
      Row({ space: 8 }) {
        Text('MP')
          .width(34)
          .height(34)
          .fontSize(12)
          .fontWeight(FontWeight.Bold)
          .fontColor(COL_OBSIDIAN)
          .textAlign(TextAlign.Center)
          .backgroundColor(COL_GOLD)
          .borderRadius(10)

        Column({ space: 1 }) {
          Text('MILEPOST')
            .fontSize(15)
            .fontWeight(FontWeight.Bolder)
            .letterSpacing(1.5)
            .fontColor(COL_PEARL)
          Text('● Aegis Protected · SG PDPA')
            .fontSize(10)
            .fontColor(COL_EMERALD)
        }
        .alignItems(HorizontalAlign.Start)
        .layoutWeight(1)

        Text(this.activeCountry)
          .fontSize(11)
          .fontWeight(FontWeight.Bold)
          .fontColor(COL_GOLD)
          .padding({ left: 10, right: 10, top: 5, bottom: 5 })
          .backgroundColor(COL_SURFACE)
          .border({ width: 1, color: COL_BORDER })
          .borderRadius(99)
          .onClick(() => this.cycleCountry())

        Text('SYNC')
          .fontSize(10)
          .fontWeight(FontWeight.Bold)
          .fontColor(COL_EMERALD)
          .padding({ left: 9, right: 9, top: 5, bottom: 5 })
          .backgroundColor(COL_SURFACE)
          .border({ width: 1, color: COL_BORDER })
          .borderRadius(99)
          .onClick(() => this.runHook('window.MilepostNativeHooks && window.MilepostNativeHooks.triggerAutoSyncNow();'))

        Text('Account')
          .fontSize(11)
          .fontWeight(FontWeight.Bold)
          .fontColor(COL_OBSIDIAN)
          .padding({ left: 10, right: 10, top: 6, bottom: 6 })
          .backgroundColor(COL_GOLD)
          .borderRadius(99)
          .onClick(() => this.runHook("window.MilepostNativeHooks && window.MilepostNativeHooks.openAuthModal('login');"))
      }
      .width('100%')
      .padding({ left: 14, right: 14, top: 10, bottom: 10 })
      .backgroundColor(COL_OBSIDIAN)

      Divider().color(COL_BORDER).strokeWidth(1)

      // 2. Main Milepost Aviation Lounge Workspace or Emergency Lockdown Screen
      if (this.lockdownMessage.length > 0) {
        Column({ space: 12 }) {
          Text('Protected by Aegis Command')
            .fontSize(18)
            .fontWeight(FontWeight.Bold)
            .fontColor(COL_GOLD)
          Text(this.lockdownMessage)
            .fontSize(13)
            .fontColor(COL_SLATE)
            .textAlign(TextAlign.Center)
            .padding({ left: 24, right: 24 })
        }
        .width('100%')
        .layoutWeight(1)
        .justifyContent(FlexAlign.Center)
        .backgroundColor(COL_OBSIDIAN)
      } else {
        Stack() {
          Web({
            src: 'https://milepost.clappstudio.workers.dev/sg?nativeShell=1&platform=harmonyos',
            controller: this.webController
          })
            .javaScriptAccess(true)
            .domStorageAccess(true)
            .mixedMode(MixedMode.None)
            .backgroundColor(COL_OBSIDIAN)
            .width('100%')
            .height('100%')
            .onLoadIntercept((event) => {
              const reqUrl = event.data.getRequestUrl();
              return !this.isUrlAllowed(reqUrl);
            })

          if (this.showMoreMenu) {
            Column({ space: 8 }) {
              Text('Milepost Tools & Singapore PDPA')
                .fontSize(14)
                .fontWeight(FontWeight.Bold)
                .fontColor(COL_GOLD)
                .margin({ bottom: 4 })
              Button('Trip Redemption Goals').width('100%').backgroundColor(COL_SURFACE).fontColor(COL_PEARL)
                .onClick(() => this.switchTab('goals'))
              Button('Verify Huawei BioAuthn Lock').width('100%').backgroundColor(COL_SURFACE).fontColor(COL_PEARL)
                .onClick(() => { this.showMoreMenu = false; this.verifyHuaweiBiometric(); })
              Button('Singapore PDPA Privacy & Governance').width('100%').backgroundColor(COL_SURFACE).fontColor(COL_PEARL)
                .onClick(() => this.switchTab('privacy'))
              Button('Help Center & Support').width('100%').backgroundColor(COL_SURFACE).fontColor(COL_PEARL)
                .onClick(() => this.switchTab('help'))
              Button('Close Menu').width('100%').backgroundColor(COL_GOLD).fontColor(COL_OBSIDIAN)
                .onClick(() => { this.showMoreMenu = false; })
            }
            .width('92%')
            .padding(16)
            .backgroundColor(COL_OBSIDIAN)
            .border({ width: 1, color: COL_BORDER })
            .borderRadius(16)
          }
        }
        .layoutWeight(1)
        .width('100%')
      }

      Divider().color(COL_BORDER).strokeWidth(1)

      // 3. Exact Same 5-Tab Bottom Dock (Wallet, Sync Hub, Calc, Cards, More)
      Row() {
        this.DockButton('wallet', 'W', 'Wallet', () => this.switchTab('wallet'))
        this.DockButton('sync', 'S', 'Sync Hub', () => this.switchTab('sync'))
        this.DockButton('calculator', 'C', 'Calc', () => this.switchTab('calculator'))
        this.DockButton('cards', 'D', 'Cards', () => this.switchTab('cards'))
        this.DockButton('more', 'M', 'More', () => { this.showMoreMenu = !this.showMoreMenu; })
      }
      .width('100%')
      .padding({ left: 8, right: 8, top: 8, bottom: 10 })
      .backgroundColor(COL_SURFACE)
    }
    .width('100%')
    .height('100%')
    .backgroundColor(COL_OBSIDIAN)
  }
}
