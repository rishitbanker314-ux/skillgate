"use client";

import { useEffect, useState } from "react";
import { Award, CheckCircle2, Clock } from "lucide-react";
import {
  AnimatedCounter,
  AnimatedProgressBar,
  usePrefersReducedMotion,
} from "@/components/landing/MotionPrimitives";

export interface PreviewMetrics {
  readinessPct: number;
  technicalNumerator: number;
  technicalDenominator: number;
  communicationNumerator: number;
  communicationDenominator: number;
  pipeline: {
    applied: number;
    screening: number;
    interview: number;
    offered: number;
    accepted: number;
  };
  activities: { title: string; subtitle: string; time: string; dot: string }[];
}

export function HeroDashboardPreview({
  metrics,
}: {
  metrics: PreviewMetrics;
}) {
  const reduced = usePrefersReducedMotion();
  const [entered, setEntered] = useState(false);
  const [statusReady, setStatusReady] = useState(false);

  useEffect(() => {
    if (reduced) {
      return;
    }

    const enterTimer = window.setTimeout(() => setEntered(true), 120);
    const readyTimer = window.setTimeout(() => setStatusReady(true), 1550);
    return () => {
      window.clearTimeout(enterTimer);
      window.clearTimeout(readyTimer);
    };
  }, [reduced]);

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, metrics.readinessPct));
  const strokeOffset = circumference - (clamped / 100) * circumference;

  const stages = [
    { label: "Applied", value: metrics.pipeline.applied, color: "bg-[#b9572d]" },
    { label: "Screening", value: metrics.pipeline.screening, color: "bg-[#737843]" },
    { label: "Interview", value: metrics.pipeline.interview, color: "bg-[#8298aa]" },
    { label: "Offer", value: metrics.pipeline.offered, color: "bg-[#c8724b]" },
    { label: "Accepted", value: metrics.pipeline.accepted, color: "bg-[#8a905b]" },
  ];

  const isShown = reduced || entered;
  const showReady = reduced || statusReady;

  return (
    <div
      className="rounded-3xl border border-[#ded3c2] bg-[#fbf8f2] p-5 shadow-md sm:p-6"
      style={
        reduced
          ? undefined
          : {
              opacity: isShown ? 1 : 0,
              transform: isShown
                ? "translate3d(0, 0, 0)"
                : "translate3d(0, 22px, 0)",
              transition:
                "opacity 700ms cubic-bezier(0.22, 1, 0.36, 1) 450ms, transform 750ms cubic-bezier(0.22, 1, 0.36, 1) 450ms",
            }
      }
    >
      {/* Top Preview Window Header */}
      <div className="flex items-center justify-between border-b border-[#ded3c2]/80 pb-3.5">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#eee6d7] text-[#737843]">
            <Award className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold text-[#2c241f]">
              Readiness Progress
            </p>
            <p className="text-[11px] text-[#756b60]">
              Live placement &amp; skill overview
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors duration-500 ${
            showReady
              ? "border-[#c2c8a3] bg-[#d9ddc2]/70 text-[#535931]"
              : "border-[#dfd0b3] bg-[#f3ead8] text-[#756b60]"
          }`}
        >
          {showReady ? (
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Clock className="h-3 w-3" aria-hidden="true" />
          )}
          <span>{showReady ? "Ready" : "Preparing"}</span>
        </span>
      </div>

      {/* Circular Readiness + Skill Bars */}
      <div className="mt-5 flex flex-col items-center gap-5 rounded-2xl border border-[#ded3c2]/75 bg-[#f7f1e8]/65 p-4 sm:flex-row">
        <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
          <svg
            viewBox="0 0 108 108"
            className="-rotate-90 h-full w-full"
            aria-hidden="true"
          >
            <circle
              cx="54"
              cy="54"
              r={radius}
              fill="none"
              stroke="#e9dcc8"
              strokeWidth="10"
            />
            <circle
              cx="54"
              cy="54"
              r={radius}
              fill="none"
              stroke="#b9572d"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={isShown ? strokeOffset : circumference}
              style={
                reduced
                  ? undefined
                  : {
                      transition:
                        "stroke-dashoffset 1100ms cubic-bezier(0.22, 1, 0.36, 1) 650ms",
                    }
              }
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <AnimatedCounter
              target={clamped}
              suffix="%"
              immediate
              delayMs={600}
              durationMs={1000}
              className="text-xl font-bold text-[#2c241f]"
            />
            <span className="text-[11px] text-[#756b60]">Readiness</span>
          </div>
        </div>

        <div className="w-full flex-1 space-y-3.5">
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-medium text-[#2c241f]">Technical Skills</span>
              <span className="font-mono text-[#756b60]">
                {metrics.technicalNumerator} / {metrics.technicalDenominator}
              </span>
            </div>
            <AnimatedProgressBar
              value={metrics.technicalNumerator}
              max={metrics.technicalDenominator}
              barClassName="bg-[#b9572d]"
              immediate
              delayMs={750}
              label="Technical Skills"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-medium text-[#2c241f]">Communication</span>
              <span className="font-mono text-[#756b60]">
                {metrics.communicationNumerator} /{" "}
                {metrics.communicationDenominator}
              </span>
            </div>
            <AnimatedProgressBar
              value={metrics.communicationNumerator}
              max={metrics.communicationDenominator}
              barClassName="bg-[#737843]"
              immediate
              delayMs={900}
              label="Communication"
            />
          </div>
        </div>
      </div>

      {/* Pipeline Bar Strip */}
      <div className="mt-4 rounded-2xl border border-[#ded3c2]/75 bg-[#f7f1e8]/65 p-4">
        <p className="text-xs font-semibold text-[#2c241f]">
          Internship Pipeline
        </p>
        <div className="mt-3 grid grid-cols-5 items-end gap-1.5">
          {stages.map((stage, idx) => (
            <div
              key={stage.label}
              className="space-y-1.5"
              style={
                reduced
                  ? undefined
                  : {
                      opacity: isShown ? 1 : 0,
                      transform: isShown
                        ? "translate3d(0, 0, 0)"
                        : "translate3d(0, 8px, 0)",
                      transition: `opacity 450ms ease ${900 + idx * 90}ms, transform 500ms cubic-bezier(0.22, 1, 0.36, 1) ${900 + idx * 90}ms`,
                    }
              }
            >
              <p className="truncate text-[10px] font-medium text-[#756b60]">
                {stage.label}
              </p>
              <div
                className={`flex h-7 items-center justify-center rounded-md text-[11px] font-semibold text-[#fbf8f2] ${stage.color}`}
              >
                {stage.value}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Subtle Activity Feed Items */}
      <div className="mt-4 space-y-2">
        {metrics.activities.slice(0, 2).map((act, idx) => (
          <div
            key={act.title}
            className="flex items-center justify-between gap-3 rounded-xl border border-[#ded3c2]/70 bg-[#fbf8f2] px-3.5 py-2"
            style={
              reduced
                ? undefined
                : {
                    opacity: isShown ? 1 : 0,
                    transform: isShown
                      ? "translate3d(0, 0, 0)"
                      : "translate3d(0, 8px, 0)",
                    transition: `opacity 500ms ease ${1250 + idx * 140}ms, transform 500ms ease ${1250 + idx * 140}ms`,
                  }
            }
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className={`h-2 w-2 shrink-0 rounded-full ${act.dot}`} />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#2c241f]">
                  {act.title}
                </p>
                <p className="truncate text-[11px] text-[#756b60]">
                  {act.subtitle}
                </p>
              </div>
            </div>
            <span className="shrink-0 text-[11px] text-[#756b60]">
              {act.time}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
