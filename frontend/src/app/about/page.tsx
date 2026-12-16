import { ArrowRight, CircleHelp, Scale, ShieldCheck, Tags } from "lucide-react"
import Link from "next/link"

import { PipelineDiagram } from "@/components/vera/pipeline-diagram"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { agentEvaluations, aspectEvaluations, benchmarkRounds, type CompletedBenchmarkRound } from "@/content/benchmarks"
import { pageMetadata } from "@/lib/metadata"

export const metadata = pageMetadata("Methodology", "How VERA combines review signals, aspect sentiment, and honest uncertainty, with transparent model limitations.", "/about")

const toc = [
  ["pipeline", "Signal pipeline"],
  ["agents", "Agent metrics"],
  ["uncertainty", "Honest uncertainty"],
  ["rankings", "Fair rankings"],
  ["labels", "Labels and validation"],
  ["benchmarks", "Benchmarks"],
  ["limitations", "Limitations"],
] as const

function BenchmarkResults({ round }: { round: CompletedBenchmarkRound }) {
  const rows = [
    { label: "15-fold grouped CV MAE", vera: `${round.crossValidation.veraMae} ± ${round.crossValidation.veraStd}`, reference: `Stars ${round.crossValidation.starsMae} ± ${round.crossValidation.starsStd}` },
    { label: "Held-out test MAE", vera: String(round.heldOut.veraMae), reference: `Stars ${round.heldOut.starsMae}` },
    { label: "90% interval coverage", vera: `${round.coverage.value}%`, reference: `n = ${round.coverage.reviews}` },
    { label: "Label agreement κ", vera: String(round.agreement.selfKappa), reference: `LLM ref. ${round.agreement.referenceLlmKappa.toFixed(3)}` },
    { label: `${round.latency.kind} CPU latency`, vera: `≈ ${round.latency.valueSeconds}s`, reference: `max ${round.latency.maxSeconds}s / ${round.latency.scope}` },
  ]

  return (
    <div className="mt-5 overflow-hidden rounded-card border border-border bg-card">
      <dl className="divide-y divide-border sm:hidden">
        {rows.map((row) => (
          <div key={row.label} className="grid gap-3 p-4">
            <dt className="text-sm font-medium">{row.label}</dt>
            <dd className="grid grid-cols-2 gap-3 text-sm">
              <span><span className="block text-xs text-muted-foreground">VERA</span><span className="metric-number mt-1 block font-semibold">{row.vera}</span></span>
              <span><span className="block text-xs text-muted-foreground">Reference</span><span className="metric-number mt-1 block text-muted-foreground">{row.reference}</span></span>
            </dd>
          </div>
        ))}
      </dl>
      <table className="hidden w-full text-left text-sm sm:table">
        <caption className="sr-only">{round.label} benchmark measurements</caption>
        <thead className="border-b border-border bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-3 font-medium">Measure</th><th className="px-4 py-3 text-right font-medium">VERA</th><th className="px-4 py-3 text-right font-medium">Reference</th></tr></thead>
        <tbody className="divide-y divide-border">{rows.map((row) => <tr key={row.label}><td className="px-4 py-3">{row.label}</td><td className="metric-number px-4 py-3 text-right font-semibold">{row.vera}</td><td className="metric-number px-4 py-3 text-right text-muted-foreground">{row.reference}</td></tr>)}</tbody>
      </table>
      <div className="grid gap-1 border-t border-border bg-muted/35 px-4 py-3 text-xs text-muted-foreground sm:grid-cols-2">
        <p>VERA won {round.crossValidation.foldsWon} grouped folds.</p>
        <p className="sm:text-right">Wilcoxon p = {round.crossValidation.wilcoxon}.</p>
      </div>
    </div>
  )
}

function MethodSection({ id, icon, title, children }: { id: string; icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28 border-t border-border pt-10">
      <div className="max-w-[68ch]">
        <div className="flex items-center gap-2 text-primary">{icon}<span className="eyebrow">VERA method</span></div>
        <h2 className="section-heading mt-3">{title}</h2>
        <div className="mt-4 leading-7 text-muted-foreground">{children}</div>
      </div>
    </section>
  )
}

export default function AboutPage() {
  return (
    <>
      <header className="page-hero grid items-end gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(18rem,0.7fr)]">
        <div><p className="eyebrow">Methodology</p><h1 className="display-title mt-3 max-w-4xl">How VERA reads a review.</h1></div>
        <p className="max-w-xl text-base leading-7 text-muted-foreground">Text-derived experience, calibrated uncertainty, and limitations shown in plain language.</p>
      </header>

      <div className="grid items-start gap-10 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="On this page" className="sticky top-24 hidden border-l border-border pl-4 lg:block">
          <p className="mb-2 text-xs font-medium text-muted-foreground">On this page</p>
          {toc.map(([href, label]) => <a key={href} href={`#${href}`} className="block min-h-11 border-l-2 border-transparent px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground">{label}</a>)}
        </nav>

        <article className="min-w-0 pb-10">
          <section id="pipeline" className="scroll-mt-28">
            <div className="max-w-[68ch]"><p className="eyebrow">Signal pipeline</p><h2 className="section-heading mt-3">Seven signals, one calibrated result.</h2><p className="mt-4 leading-7 text-muted-foreground">Each stage contributes a bounded piece of evidence. Fusion combines those signals into the score; calibration turns measured residual error into an interval.</p></div>
            <div className="mt-7"><PipelineDiagram/></div>
          </section>

          <section id="agents" className="mt-14 scroll-mt-28 border-t border-border pt-10">
            <div className="max-w-[68ch]">
              <p className="eyebrow">Agent &amp; Stage Metrics</p>
              <h2 className="section-heading mt-3">Per-agent evaluation evidence.</h2>
              <p className="mt-4 leading-7 text-muted-foreground">Only trained ML stages and post-fusion calibration have held-out evaluation metrics in the completed reports. Deterministic and heuristic agents are listed explicitly without fabricated numbers.</p>
            </div>

            <div className="mt-6 overflow-hidden rounded-card border border-border bg-card">
              <div className="divide-y divide-border md:hidden">
                {agentEvaluations.map((row) => (
                  <div key={row.agent} className="grid gap-2 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{row.agent}</span>
                      <Badge variant={row.status === "measured" ? "secondary" : "outline"} className="text-[11px]">
                        {row.status === "measured" ? "Measured" : "Heuristic / Rule"}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{row.modelType}</p>
                    <p className="metric-number text-sm font-semibold text-foreground">{row.primaryMetrics}</p>
                    <p className="text-xs leading-5 text-muted-foreground">{row.secondaryMetrics}</p>
                    <p className="text-[11px] text-muted-foreground">Split: {row.evaluationSplit}</p>
                  </div>
                ))}
              </div>

              <table className="hidden w-full text-left text-sm md:table">
                <caption className="sr-only">Per-agent evaluation metrics from Round 2 reports</caption>
                <thead className="border-b border-border bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Agent / Stage</th>
                    <th className="px-4 py-3 font-medium">Evaluation Metrics</th>
                    <th className="px-4 py-3 font-medium">Dataset / Split</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border align-top">
                  {agentEvaluations.map((row) => (
                    <tr key={row.agent}>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">{row.agent}</span>
                          <Badge variant={row.status === "measured" ? "secondary" : "outline"} className="text-[10px]">
                            {row.status === "measured" ? "Measured" : "Deterministic"}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{row.modelType}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className={row.status === "measured" ? "metric-number font-semibold text-foreground" : "text-muted-foreground"}>
                          {row.primaryMetrics}
                        </p>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">{row.secondaryMetrics}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground">{row.evaluationSplit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 overflow-hidden rounded-card border border-border bg-card">
              <div className="border-b border-border bg-muted/35 px-4 py-3">
                <p className="text-sm font-medium text-foreground">Agent 3 (ABSA) per-aspect breakdown — held-out test (n = 802)</p>
              </div>
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Per-aspect detection F1 and sentiment accuracy</caption>
                <thead className="border-b border-border bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Aspect</th>
                    <th className="px-4 py-2.5 text-right font-medium">Test Support</th>
                    <th className="px-4 py-2.5 text-right font-medium">Detection F1</th>
                    <th className="px-4 py-2.5 text-right font-medium">Sentiment Acc.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {aspectEvaluations.map((item) => (
                    <tr key={item.aspect}>
                      <td className="px-4 py-2.5 font-medium text-foreground">{item.aspect}</td>
                      <td className="metric-number px-4 py-2.5 text-right text-muted-foreground">{item.support}</td>
                      <td className="metric-number px-4 py-2.5 text-right font-semibold">{item.detectionF1.toFixed(4)}</td>
                      <td className="metric-number px-4 py-2.5 text-right font-semibold">
                        {item.sentimentAccuracy.toFixed(1)}% <span className="font-normal text-xs text-muted-foreground">(n={item.sentimentN})</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="mt-14 grid gap-10 md:grid-cols-2">
            <MethodSection id="uncertainty" icon={<ShieldCheck className="size-5" strokeWidth={1.5}/>} title="Honest uncertainty">
              <p>Split-conformal calibration targets 90% coverage of held-out reference labels. An interval describes empirical coverage across comparable examples, not the probability that one prediction is correct.</p>
            </MethodSection>
            <MethodSection id="rankings" icon={<Scale className="size-5" strokeWidth={1.5}/>} title="Fair rankings">
              <p>Empirical Bayes shrinkage moves a product&apos;s trust-weighted mean toward the population mean in proportion to uncertainty. Small or inconsistent review sets cannot dominate through a fragile average.</p>
            </MethodSection>
          </div>

          <MethodSection id="labels" icon={<Tags className="size-5" strokeWidth={1.5}/>} title="Labels and validation">
            <p>Round 1 uses 1,059 labeled reviews across 878 products, and Round 2 expands to 4,000 labeled reviews across 2,705 products (2,422 train / 776 calibration / 802 held-out test). The reference annotations used for agreement were produced by Claude (an LLM), not by humans. Agreement therefore measures consistency with an LLM reference, not human validation.</p>
          </MethodSection>

          <section id="benchmarks" className="mt-14 scroll-mt-28 border-t border-border pt-10">
            <div className="max-w-[68ch]"><p className="eyebrow">Benchmarks</p><h2 className="section-heading mt-3">Measured, not implied.</h2><p className="mt-4 leading-7 text-muted-foreground">Every displayed value comes from completed reports. No production metric is inferred from UI behavior.</p></div>
            {benchmarkRounds.map((round) => <div key={round.round} className="mt-8"><p className="text-sm font-medium text-muted-foreground">{round.label} · {round.products.toLocaleString()} products · {round.labelSource}</p><BenchmarkResults round={round}/></div>)}
          </section>

          <section id="limitations" className="mt-14 scroll-mt-28 border-t border-border pt-10">
            <div className="flex items-center gap-2 text-primary"><CircleHelp className="size-5" strokeWidth={1.5}/><span className="eyebrow">Read with care</span></div>
            <h2 className="section-heading mt-3">Limitations</h2>
            <ul className="mt-6 grid gap-px overflow-hidden rounded-card border border-border bg-border sm:grid-cols-2">
              <li className="bg-card p-5 leading-7 text-muted-foreground"><strong className="block text-foreground">No established ground truth</strong>“Experience” is a modeled target based on LLM-generated labels.</li>
              <li className="bg-card p-5 leading-7 text-muted-foreground"><strong className="block text-foreground">A narrow domain</strong>Models are trained on English Amazon earbud reviews. Other languages and categories are flagged, not reliably scored.</li>
              <li className="bg-card p-5 leading-7 text-muted-foreground"><strong className="block text-foreground">Not fraud detection</strong>Review quality is a weighting signal. It does not verify purchases or prove authenticity.</li>
              <li className="bg-card p-5 leading-7 text-muted-foreground"><strong className="block text-foreground">Intervals are empirical</strong>Coverage on a test set does not guarantee coverage for every future input or distribution shift.</li>
            </ul>
          </section>

          <div className="mt-12 border-t border-border pt-8"><Button asChild size="lg"><Link href="/">Analyze a review<ArrowRight/></Link></Button></div>
        </article>
      </div>
    </>
  )
}
