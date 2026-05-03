import { useEffect, useMemo, useState } from "react";
import type { AssignmentResult, Participant, TournamentSettings as TS } from "./types";
import StepIndicator from "./components/StepIndicator";
import TournamentSettings, { makeDefaultGroups } from "./components/TournamentSettings";
import ExcelUpload from "./components/ExcelUpload";
import AutoAssignment from "./components/AutoAssignment";
import AssignmentResultView from "./components/AssignmentResult";
import ExportButtons from "./components/ExportButtons";
import { ToastProvider, useToast } from "./components/ui/Toast";
import Button from "./components/ui/Button";
import { saveAll, loadAll, clearAll } from "./utils/storage";
import { validateParticipants } from "./utils/validation";

function buildDefaultSettings(): TS {
  const today = new Date();
  today.setDate(today.getDate() + 30);
  const defaultDate = today.toISOString().slice(0, 10);
  return {
    tournamentName: "제1회 파크골프 대회",
    venueName: "○○ 파크골프장",
    venueAddress: "경기 성남시 분당구",
    dates: [defaultDate],
    groupCount: 4,
    groupsByDate: { [defaultDate]: makeDefaultGroups(defaultDate, 4) },
    minPlayersPerTeam: 3,
    maxPlayersPerTeam: 4,
    genderMode: "separate",
  };
}

function AppInner() {
  const toast = useToast();

  // 초기 상태: localStorage 우선
  const initial = useMemo(() => {
    const saved = loadAll();
    return {
      settings: (saved?.settings as TS) ?? buildDefaultSettings(),
      participants: (saved?.participants as Participant[]) ?? [],
      result: (saved?.result as AssignmentResult | null) ?? null,
      step: (saved?.step as number) ?? 1,
    };
  }, []);

  const [step, setStep] = useState<number>(initial.step);
  const [settings, setSettings] = useState<TS>(initial.settings);
  const [participants, setParticipants] = useState<Participant[]>(initial.participants);
  const [result, setResult] = useState<AssignmentResult | null>(initial.result);
  const [hasRestored, setHasRestored] = useState<boolean>(
    !!(initial.participants.length || initial.result)
  );

  // 자동 저장 (debounce-ish)
  useEffect(() => {
    const t = setTimeout(() => {
      saveAll({ settings, participants, result, step });
    }, 300);
    return () => clearTimeout(t);
  }, [settings, participants, result, step]);

  useEffect(() => {
    const validated = validateParticipants(participants);
    const pmap = new Map(validated.map((p) => [p.id, p]));

    setResult((prev) => {
      if (!prev) return prev;

      const assignments = prev.assignments.filter((a) => pmap.has(a.participantId));
      const assignedIds = new Set(assignments.map((a) => a.participantId));
      const invalidIds = new Set(
        validated.filter((p) => (p.errors ?? []).length > 0).map((p) => p.id)
      );

      let unassignedParticipants = prev.unassignedParticipants
        .map((p) => pmap.get(p.id))
        .filter(
          (p): p is Participant =>
            !!p && !assignedIds.has(p.id) && !invalidIds.has(p.id)
        );

      const knownIds = new Set([
        ...assignedIds,
        ...invalidIds,
        ...unassignedParticipants.map((p) => p.id),
      ]);
      validated.forEach((p) => {
        if (!knownIds.has(p.id) && (p.errors ?? []).length === 0) {
          unassignedParticipants.push(p);
          knownIds.add(p.id);
        }
      });

      const invalidParticipants = validated.filter(
        (p) => invalidIds.has(p.id) && !assignedIds.has(p.id)
      );
      const preferenceUnmatched = assignments.filter((a) => {
        const p = pmap.get(a.participantId);
        return !!p && !a.preferenceMatched && !!(p.preferredDate || p.preferredGroup);
      }).length;

      return {
        ...prev,
        assignments,
        unassignedParticipants,
        invalidParticipants,
        validatedParticipants: validated,
        summary: {
          ...prev.summary,
          total: validated.length,
          assigned: assignments.length,
          unassigned: unassignedParticipants.length,
          invalid: invalidParticipants.length,
          preferenceUnmatched,
        },
      };
    });
  }, [participants]);

  // 키보드 단축키: ← → 단계 이동, Esc filter clear
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        ["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement)?.tagName ?? "")
      )
        return;
      if (e.key === "ArrowRight") setStep((s) => Math.min(5, s + 1));
      if (e.key === "ArrowLeft") setStep((s) => Math.max(1, s - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // 단계 진행 가능 여부
  const canGo = (target: number): boolean => {
    if (target <= 1) return true;
    if (target >= 2 && (!settings.tournamentName || !settings.venueAddress || settings.dates.length === 0))
      return false;
    if (target >= 3 && participants.length === 0) return false;
    if (target >= 4 && !result) return false;
    if (target >= 5 && !result) return false;
    return true;
  };

  // 다음 단계 검증
  const goNext = () => {
    const next = step + 1;
    if (!canGo(next)) {
      if (next === 2) toast.show("대회명/주소/날짜를 먼저 입력해주세요", "error");
      else if (next === 3) toast.show("참가자 명단을 먼저 업로드해주세요", "error");
      else if (next === 4) toast.show("자동 배정을 먼저 실행해주세요", "error");
      else if (next === 5) toast.show("자동 배정을 먼저 실행해주세요", "error");
      return;
    }
    setStep(next);
  };

  const reset = () => {
    if (!confirm("모든 입력을 초기화합니다. 계속할까요?")) return;
    clearAll();
    setSettings(buildDefaultSettings());
    setParticipants([]);
    setResult(null);
    setStep(1);
    setHasRestored(false);
    toast.show("초기화했습니다", "info");
  };

  return (
    <div className="min-h-screen p-6 max-w-[1400px] mx-auto">
      <header className="mb-4 flex items-center justify-between flex-wrap gap-2 no-print">
        <div>
          <h1 className="text-2xl font-bold text-emerald-900">
            ⛳ 파크골프 대회 대진표 자동 구성 앱
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            희망조건·거리·성별 규칙으로 자동 배정 · 자동 저장됨
          </p>
        </div>
        <div className="flex gap-2 items-center">
          {hasRestored && (
            <span className="badge bg-emerald-100 text-emerald-800">이전 작업 복원됨</span>
          )}
          <Button variant="secondary" size="sm" onClick={reset}>
            🗑 전체 초기화
          </Button>
        </div>
      </header>

      <StepIndicator step={step} setStep={setStep} canGo={canGo} />

      {step === 1 && <TournamentSettings settings={settings} setSettings={setSettings} />}
      {step === 2 && (
        <ExcelUpload
          participants={participants}
          setParticipants={setParticipants}
          settings={settings}
        />
      )}
      {step === 3 && (
        <AutoAssignment
          participants={participants}
          settings={settings}
          result={result}
          setResult={setResult}
          onGoNext={() => setStep(4)}
        />
      )}
      {step === 4 && (
        <AssignmentResultView
          participants={participants}
          setParticipants={setParticipants}
          settings={settings}
          result={result}
          setResult={setResult}
        />
      )}
      {step === 5 && (
        <ExportButtons participants={participants} settings={settings} result={result} />
      )}

      <div className="mt-6 flex justify-between no-print">
        <Button variant="secondary" onClick={() => setStep(Math.max(1, step - 1))} disabled={step === 1}>
          ← 이전
        </Button>
        <Button onClick={goNext} disabled={step === 5}>
          다음 →
        </Button>
      </div>

      <footer className="mt-10 text-center text-xs text-slate-400 no-print">
        React + TypeScript + Vite + Tailwind + xlsx · 추후 카카오/네이버 지도 API로 distanceService 교체 가능 ·
        키보드 ← → 로 단계 이동
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppInner />
    </ToastProvider>
  );
}
