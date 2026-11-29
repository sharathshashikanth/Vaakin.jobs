"use client";
import { useAppCtx } from "./AppProvider";
import { Header } from "./Header";
import { Tabs } from "./Tabs";
import { LanguagePicker } from "./LanguagePicker";
import { HelpPanel } from "./HelpPanel";
import { SampleChip, TopBanner, WelcomeBack } from "./Notices";
import { SpeakScreen } from "./speak/SpeakScreen";
import { ResumeScreen } from "./resume/ResumeScreen";
import { JobsScreen } from "./jobs/JobsScreen";
import { LivePreview } from "./resume/LivePreview";

/** Phone: one screen with tabs at the top (like WhatsApp). Wide: Speak on the left, Resume / Jobs on the right. */
export function Shell() {
  const a = useAppCtx();
  if (!a.mounted) return null;
  const { t, isWide, showLang, step, complete } = a;
  const extras = (<><WelcomeBack /><HelpPanel /><SampleChip /><TopBanner /></>);

  if (!isWide) {
    return (
      <div className="ph">
        <div className="ban pad-x"><Header /></div>
        {!showLang && <div className="phh pad-x"><Tabs /></div>}
        <div className="phs">
          <div className="pin pad-x">
            {showLang ? <LanguagePicker /> : (
              <>
                {extras}
                {step === 1 ? <SpeakScreen /> : step === 2 ? <ResumeScreen /> : <JobsScreen />}
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Wide screen, resume not finished: it takes shape on the right while the person speaks.
  const right = step === 3 ? <JobsScreen /> : complete ? <ResumeScreen /> : <LivePreview />;

  return (
    <div className="wide">
      <div className="wide-top">
        <div className="wide-frame">
          <div className="ban" style={{ padding: "2px 16px 0" }}><Header /></div>
          {!showLang && <Tabs />}
        </div>
      </div>
      {extras}
      {showLang ? <div style={{ maxWidth: 380, margin: "14px auto 0" }}><LanguagePicker /></div> : (
        <div className="wide-grid">
          <div style={{ paddingTop: 4 }}><SpeakScreen /></div>
          <div id="resume-pane">{right}</div>
        </div>
      )}
    </div>
  );
}
