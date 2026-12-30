import { useEffect, useRef, useState } from "react";
import { MessageSquareText, Send, Sparkles, X } from "lucide-react";
import type { PortfolioSummary, WorkspaceState } from "../../shared/types.ts";
import type { CountryCode, LanguageCode } from "../../shared/countries.ts";
import type { UiStrings } from "../../shared/i18n.ts";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface AssistantChatProps {
  workspace: WorkspaceState;
  summary: PortfolioSummary;
  countryCode: CountryCode;
  language: LanguageCode;
  homeCurrency: string;
  strings: UiStrings;
  externalOpenSignal?: number;
}

export function AssistantChat({
  workspace,
  summary,
  countryCode,
  language,
  homeCurrency,
  strings,
  externalOpenSignal = 0,
}: AssistantChatProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (externalOpenSignal > 0) {
      setOpen(true);
    }
  }, [externalOpenSignal]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  async function sendQuestion(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);

    try {
      const portfolioContext = {
        totalPoints: summary.totalPointsAcrossPrograms,
        estimatedValue: summary.totalEstimatedValue,
        programs: workspace.programs.map((p) => ({
          name: p.name,
          balance: summary.programMetricsMap[p.id]?.totalCurrentBalance ?? p.startingBalance,
          unit: p.unitName,
          cpp: p.valuationCpp,
        })),
        cards: workspace.cards.map((c) => {
          const cm = summary.cardMetricsMap[c.id];
          const prog = workspace.programs.find((p) => p.id === c.programId);
          return {
            name: c.name,
            issuer: c.issuer,
            currency: c.currency,
            program: prog?.shortName ?? "Points",
            blockSize: c.blockSize,
            roundingMode: c.roundingMode,
            topCategories: c.categories
              .slice(0, 4)
              .map(
                (cat) =>
                  `${cat.label} (${cat.rate + (cat.deferredRate || 0)}×${
                    cat.monthlyCapSpend ? `, cap ${cat.monthlyCapSpend}/mo` : ""
                  })`
              )
              .join("; "),
            unlockStatus: c.unlockEnabled
              ? `${c.unlockLabel}: ${Math.round(cm?.unlockSpend ?? 0)} / ${c.unlockTarget} (${
                  cm?.unlockUnlocked ? "Unlocked" : "In Progress"
                })`
              : undefined,
            capStatus:
              cm && cm.currentMonthCaps.length > 0
                ? cm.currentMonthCaps
                    .map((cap) => `${cap.label}: ${Math.round(cap.used)}/${cap.limit}`)
                    .join("; ")
                : undefined,
          };
        }),
        goals: workspace.goals.map((g) => ({
          title: g.title,
          program:
            workspace.programs.find((p) => p.id === g.programId)?.shortName ?? "Program",
          targetPoints: g.targetPoints,
          currentBalance: summary.programMetricsMap[g.programId]?.totalCurrentBalance ?? 0,
        })),
      };

      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: messages.slice(-8).map((m) => ({
            role: m.role,
            content: m.content,
          })),
          language,
          country: countryCode,
          homeCurrency,
          portfolioContext,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      const replyText =
        data.reply ||
        data.error ||
        "I had trouble reaching the assistant right now. Please try again in a moment.";

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: replyText,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content:
            "Could not connect right now. Check your connection and try asking again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {/* Floating Welcoming Trigger */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-5 sm:right-7 z-40 inline-flex items-center gap-2.5 bg-[#171614] hover:bg-[#C85A32] text-[#FAF7F2] px-4 py-3 rounded-full shadow-[0_12px_32px_rgba(23,22,20,0.22)] transition-colors duration-200 cursor-pointer"
          aria-label={strings.askGuide}
        >
          <Sparkles className="w-4 h-4 text-[#DFB878]" strokeWidth={1.8} />
          <span className="text-xs font-medium tracking-wide">{strings.askGuide}</span>
        </button>
      )}

      {/* Editorial Chat Drawer */}
      {open && (
        <aside
          aria-label={strings.guideTitle}
          className="fixed bottom-5 right-4 sm:right-7 z-50 w-[calc(100vw-2rem)] sm:w-[400px] h-[540px] max-h-[82vh] flex flex-col bg-[#FFFFFF] border border-[#D9D4C9] rounded-[6px] shadow-[0_24px_64px_rgba(23,22,20,0.22)] overflow-hidden animate-page-enter"
        >
          {/* Header */}
          <div className="px-5 py-4 bg-[#171614] text-[#FAF7F2] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#C85A32]/25 border border-[#DFB878]/40 flex items-center justify-center">
                <MessageSquareText className="w-4 h-4 text-[#DFB878]" strokeWidth={1.6} />
              </div>
              <div>
                <h3 className="font-editorial text-lg leading-none text-[#FAF7F2]">
                  {strings.guideTitle}
                </h3>
                <p className="text-[11px] text-[#C5BFB4] mt-0.5">
                  Personalized to your live cards &amp; goals
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[#C5BFB4] hover:text-[#FFFFFF] p-1 cursor-pointer"
              aria-label="Close AI Assistant"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#FAF7F2]"
          >
            {messages.length === 0 ? (
              <div className="space-y-4 pt-2">
                <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[4px] p-4 text-xs text-[#3A3833] leading-relaxed">
                  {strings.guideSubtitle}
                </div>
                <div className="space-y-2">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-[#8B867C] px-1">
                    Quick Questions
                  </p>
                  {strings.guidePrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendQuestion(prompt)}
                      className="w-full text-left text-xs px-3.5 py-2.5 bg-[#FFFFFF] hover:bg-[#FDF1EB] border border-[#E5DFD3] hover:border-[#C85A32] rounded-[4px] text-[#171614] transition cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[86%] rounded-[4px] px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                      m.role === "user"
                        ? "bg-[#171614] text-[#FAF7F2]"
                        : "bg-[#FFFFFF] border border-[#E5DFD3] text-[#171614]"
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              ))
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[4px] px-3.5 py-2.5 text-xs text-[#8B867C]">
                  Thinking through your cards…
                </div>
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion(input);
            }}
            className="p-3 bg-[#FFFFFF] border-t border-[#E5DFD3] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={strings.guidePlaceholder}
              className="flex-1 bg-[#FAF7F2] border border-[#DDD7CB] rounded-[3px] px-3 py-2 text-xs text-[#171614] placeholder:text-[#9A958C] focus:outline-none focus:border-[#C85A32]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="w-9 h-9 rounded-[3px] bg-[#C85A32] hover:bg-[#B04B25] disabled:opacity-40 text-white flex items-center justify-center transition cursor-pointer shrink-0"
              aria-label="Send message"
            >
              <Send className="w-3.5 h-3.5" strokeWidth={1.8} />
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
