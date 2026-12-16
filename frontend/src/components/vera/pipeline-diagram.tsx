"use client"

import { ArrowRight } from "lucide-react"

import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"

const agents = [
  { name: "Preprocess", detail: "Cleans text, checks language, and flags out-of-domain input." },
  { name: "Experience", detail: "DeBERTa-v3 regression estimating true experience (1–5) from text." },
  { name: "Aspects", detail: "Detects 10 audio aspects and classifies per-aspect sentiment." },
  { name: "Sarcasm", detail: "Detects rhetorical praise contradicted by un-negated defect reports." },
  { name: "Consistency", detail: "Measures the gap between the submitted stars and text evidence." },
  { name: "Quality", detail: "Weights review metadata without claiming authenticity or purchase proof." },
  { name: "Domain", detail: "TF-IDF + Ridge rating-pattern signal learned from 575k audio reviews." },
  { name: "Fusion", detail: "XGBoost ensemble combines signals, then conformal calibration adds a 90% interval." },
] as const

export function PipelineDiagram() {
  return (
    <div className="rounded-card border border-border bg-card p-4 sm:p-5">
      <ol className="grid overflow-hidden rounded-control border border-border bg-border sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
        {agents.map((agent, index) => (
          <li key={agent.name} className="relative bg-card not-last:border-b not-last:border-border xl:not-last:border-r xl:not-last:border-b-0">
            <HoverCard openDelay={120} closeDelay={80}>
              <HoverCardTrigger asChild>
                <button type="button" className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium transition-colors duration-150 hover:bg-muted focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:min-h-24 lg:flex-col lg:justify-center lg:px-2 lg:text-center">
                  <span>{agent.name}</span>
                  {index < agents.length - 1 && <ArrowRight className="size-3.5 shrink-0 text-primary lg:absolute lg:-right-2 lg:z-10 lg:rounded-full lg:bg-card" strokeWidth={1.5} aria-hidden="true"/>}
                </button>
              </HoverCardTrigger>
              <HoverCardContent side="top" className="w-64">
                <p className="font-heading text-lg font-semibold">{agent.name}</p>
                <p className="mt-1 text-sm leading-5 text-muted-foreground">{agent.detail}</p>
              </HoverCardContent>
            </HoverCard>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs leading-5 text-muted-foreground">Focus or hover a stage for its role. The sequence describes inference order, not private reasoning.</p>
    </div>
  )
}
