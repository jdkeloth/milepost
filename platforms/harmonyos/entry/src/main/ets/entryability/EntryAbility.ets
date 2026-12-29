// Milepost HarmonyOS NEXT EntryAbility — HUKS AES-256-GCM + Privacy Window + Aegis CyberShield
import { AbilityConstant, ConfigurationConstant, UIAbility, Want } from '@kit.AbilityKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { window } from '@kit.ArkUI';
import { CLCyberShield } from '../security/CLCyberShield';

export default class EntryAbility extends UIAbility {
  onCreate(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    this.context.getApplicationContext().setColorMode(ConfigurationConstant.ColorMode.COLOR_MODE_DARK);
    CLCyberShield.configure('milepost', 'mrd_0PsqCbhPPT_jXMasSXmFrWSG', '2.0.0');
    hilog.info(0x0000, 'Milepost', 'Milepost HarmonyOS NEXT EntryAbility initialized with CLCyberShield');
  }

  onWindowStageCreate(windowStage: window.WindowStage): void {
    // Enable HarmonyOS Privacy Window (blocks screenshots & unauthorized screen recordings)
    CLCyberShield.enablePrivacyWindow(windowStage, true);
    windowStage.loadContent('pages/Index', (err) => {
      if (err.code) {
        hilog.error(0x0000, 'Milepost', 'Failed to load Index: %{public}s', JSON.stringify(err));
      }
    });
  }
}
