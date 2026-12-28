import { useState } from "react";
import { Compass, Plus, Trash2 } from "lucide-react";
import type {
  PortfolioSummary,
  RedemptionGoal,
  WorkspaceState,
} from "../../shared/types.ts";
import { formatMoney, formatPoints } from "../../shared/engine.ts";
import type { ProgramPreset } from "../../shared/presets.ts";
import { BrandEmblemBadge } from "./CardVisual.tsx";
import { PageLink } from "./DetailViews.tsx";

interface GoalsViewProps {
  workspace: WorkspaceState;
  summary: PortfolioSummary;
  homeCurrency: string;
  countryPrefix: string;
  catalogPrograms: ProgramPreset[];
  onNavigateHref: (href: string) => void;
  onAddGoal: (goal: Omit<RedemptionGoal, "id" | "createdAt">) => Promise<void>;
  onDeleteGoal: (id: string) => Promise<void>;
}

export function GoalsView({
  workspace,
  summary,
  homeCurrency,
  countryPrefix,
  catalogPrograms,
  onNavigateHref,
  onAddGoal,
  onDeleteGoal,
}: GoalsViewProps) {
  const [title, setTitle] = useState("");
  const [programId, setProgramId] = useState(workspace.programs[0]?.id ?? "");
  const [targetPoints, setTargetPoints] = useState("");
  const [cashPrice, setCashPrice] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const effectiveProgId = workspace.programs.some((p) => p.id === programId)
    ? programId
    : workspace.programs[0]?.id ?? "";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const pts = parseFloat(targetPoints);
    if (!title.trim() || !effectiveProgId || !Number.isFinite(pts) || pts <= 0) return;

    setSubmitting(true);
    try {
      await onAddGoal({
        programId: effectiveProgId,
        title: title.trim(),
        targetPoints: pts,
        cashPriceEstimate: parseFloat(cashPrice) || 0,
        targetDate,
        notes: notes.trim(),
      });
      setTitle("");
      setTargetPoints("");
      setCashPrice("");
      setTargetDate("");
      setNotes("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-12">
      {/* Masthead */}
      <section className="pt-2 pb-8 border-b border-[#E3DFD6]">
        <p className="mp-kicker">Redemption Lookbook</p>
        <h1 className="font-editorial text-[40px] sm:text-[46px] leading-[1.08] font-normal text-[#171614] mt-1">
          Future journeys &amp; award targets
        </h1>
        <p className="text-sm text-[#66625B] max-w-2xl mt-2 leading-relaxed">
          Track how close your live program balances are to business class awards, luxury
          hotel stays, and aspirational routes — complete with implied cents-per-point yield.
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Goal Cards */}
        <div className="lg:col-span-8 space-y-5">
          {workspace.goals.length === 0 ? (
            <div className="bg-[#FFFFFF] border border-[#E3DFD6] rounded-[2px] p-12 text-center space-y-2">
              <Compass className="w-7 h-7 text-[#9A958C] mx-auto" strokeWidth={1.3} />
              <p className="font-editorial text-2xl text-[#171614]">
                No redemption targets yet
              </p>
              <p className="text-xs text-[#66625B] max-w-md mx-auto">
                Add a flight cabin or hotel stay on the right to see your live funding
                progress and real cents-per-point redemption value.
              </p>
            </div>
          ) : (
            workspace.goals.map((goal) => {
              const pm = summary.programMetricsMap[goal.programId];
              const program = workspace.programs.find((p) => p.id === goal.programId);
              const available = pm?.totalCurrentBalance ?? 0;
              const pct = Math.min(100, (available / goal.targetPoints) * 100);
              const remaining = Math.max(0, goal.targetPoints - available);
              const isFunded = available >= goal.targetPoints;
              const impliedCpp =
                goal.cashPriceEstimate > 0
                  ? (goal.cashPriceEstimate / goal.targetPoints) * 100
                  : 0;

              const presetProg = catalogPrograms.find(
                (p) => p.shortName.toLowerCase() === (program?.shortName ?? "").toLowerCase()
              );

              return (
                <article
                  key={goal.id}
                  className="bg-[#FFFFFF] border border-[#E5DFD3] hover:border-[#C85A32] rounded-[6px] p-6 sm:p-7 space-y-5 transition"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      {program && (
                        <BrandEmblemBadge
                          name={program.name}
                          shortName={program.shortName}
                          programType={program.programType}
                          brandPrimary={presetProg?.brandPrimary}
                          brandSecondary={presetProg?.brandSecondary}
                          brandCode={presetProg?.brandCode}
                          size="sm"
                        />
                      )}
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.13em] text-[#5C5850]">
                          {program?.name ?? "Loyalty Program"}
                          {goal.targetDate ? ` · Target ${goal.targetDate}` : ""}
                        </p>
                        <PageLink
                          href={`${countryPrefix}/goal/${encodeURIComponent(goal.id)}`}
                          onNavigateHref={onNavigateHref}
                          className="font-editorial text-2xl sm:text-[26px] text-[#171614] hover:text-[#C85A32] mt-0.5 leading-snug block transition"
                        >
                          {goal.title}
                        </PageLink>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`text-[11px] uppercase tracking-[0.1em] font-medium px-2.5 py-1 rounded-[2px] border whitespace-nowrap ${
                          isFunded
                            ? "bg-[#EBF2EE] text-[#1E4D3B] border-[#C6DCD0]"
                            : "bg-[#F7EFE5] text-[#9A6324] border-[#E4D1B8]"
                        }`}
                      >
                        {isFunded ? "Ready to Book" : `${Math.round(pct)}% Funded`}
                      </span>
                      <button
                        type="button"
                        onClick={() => void onDeleteGoal(goal.id)}
                        className="text-[#CFC9BC] hover:text-[#8E3B3B] p-1 cursor-pointer"
                        aria-label={`Delete ${goal.title}`}
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.6} />
                      </button>
                    </div>
                  </div>

                  {/* Progress Rule */}
                  <div className="space-y-2">
                    <div className="w-full h-[4px] bg-[#EFECE5] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 ${
                          isFunded ? "bg-[#1E4D3B]" : "bg-[#171614]"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap justify-between gap-2 text-xs font-mono tabular-nums">
                      <span className="text-[#171614]">
                        {formatPoints(available)} / {formatPoints(goal.targetPoints)}{" "}
                        <span className="text-[#66625B] font-sans">
                          {program?.unitName ?? "points"}
                        </span>
                      </span>
                      <span className="text-[#66625B]">
                        {isFunded
                          ? `${formatPoints(available - goal.targetPoints)} surplus`
                          : `${formatPoints(remaining)} more needed`}
                      </span>
                    </div>
                  </div>

                  {/* Redemption Value Strip */}
                  <div className="pt-4 border-t border-[#EFECE5] flex flex-wrap items-center justify-between gap-4 text-xs">
                    <p className="text-[#66625B] max-w-lg leading-relaxed">
                      {goal.notes || "Linked live to your program balance and logged earnings."}
                    </p>
                    {impliedCpp > 0 && (
                      <div className="text-right shrink-0">
                        <p className="font-mono text-sm font-medium text-[#1E4D3B] tabular-nums">
                          {impliedCpp.toFixed(2)}¢ / {program?.unitName.slice(0, -1) ?? "pt"}
                        </p>
                        <p className="text-[10px] uppercase tracking-wider text-[#9A958C]">
                          vs {formatMoney(goal.cashPriceEstimate, homeCurrency, 0)} cash fare
                        </p>
                      </div>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Add Goal Form */}
        <aside className="lg:col-span-4 bg-[#FFFFFF] border border-[#E3DFD6] rounded-[2px] p-6">
          <div className="pb-4 mb-5 border-b border-[#EFECE5]">
            <p className="mp-kicker">New Target</p>
            <h2 className="font-editorial text-2xl text-[#171614] mt-0.5">
              Plan a redemption
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mp-label">Trip or Redemption Title</label>
              <input
                type="text"
                required
                placeholder="e.g. SIN → LHR Business Saver"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mp-input"
              />
            </div>

            <div>
              <label className="mp-label">Loyalty Program</label>
              <select
                value={effectiveProgId}
                onChange={(e) => setProgramId(e.target.value)}
                className="mp-input"
              >
                {workspace.programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mp-label">Points Required</label>
                <input
                  type="number"
                  min="1"
                  required
                  placeholder="103500"
                  value={targetPoints}
                  onChange={(e) => setTargetPoints(e.target.value)}
                  className="mp-input font-mono"
                />
              </div>
              <div>
                <label className="mp-label">Cash Fare ({homeCurrency})</label>
                <input
                  type="number"
                  min="0"
                  placeholder="4200"
                  value={cashPrice}
                  onChange={(e) => setCashPrice(e.target.value)}
                  className="mp-input font-mono"
                />
              </div>
            </div>

            <div>
              <label className="mp-label">Target Travel Date (Optional)</label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="mp-input font-mono text-xs"
              />
            </div>

            <div>
              <label className="mp-label">Notes</label>
              <input
                type="text"
                placeholder="Cabin class, transfer partner note…"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mp-input text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !title.trim() || !targetPoints}
              className="mp-btn-primary w-full"
            >
              <Plus className="w-4 h-4" strokeWidth={1.7} />
              {submitting ? "Adding..." : "Add Redemption Goal"}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
