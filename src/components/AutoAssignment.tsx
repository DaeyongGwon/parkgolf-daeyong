import type { Dispatch, SetStateAction } from "react";
import type {
  AssignmentResult as AR,
  Participant,
  TournamentSettings,
} from "../types";
import { assignParticipants } from "../utils/scheduler";
import Card from "./ui/Card";
import Button from "./ui/Button";
import { useToast } from "./ui/Toast";

interface Props {
  participants: Participant[];
  settings: TournamentSettings;
  result: AR | null;
  setResult: Dispatch<SetStateAction<AR | null>>;
  onGoNext?: () => void;
}

function SumCard({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: "slate" | "emerald" | "amber" | "red" | "yellow";
}) {
  const colors: Record<typeof color, string> = {
    slate: "bg-slate-100 text-slate-800",
    emerald: "bg-emerald-100 text-emerald-800",
    amber: "bg-amber-100 text-amber-800",
    red: "bg-red-100 text-red-800",
    yellow: "bg-yellow-100 text-yellow-800",
  };
  return (
    <div className={`rounded-lg px-4 py-3 ${colors[color]}`}>
      <div className="text-xs font-semibold opacity-80">{label}</div>
      <div className="text-2xl font-bold tabular-nums">{value.toLocaleString()}</div>
    </div>
  );
}

export default function AutoAssignment({
  participants,
  settings,
  result,
  setResult,
  onGoNext,
}: Props) {
  const toast = useToast();

  const run = () => {
    if (participants.length === 0) {
      toast.show("참가자가 없습니다. Step 2에서 명단을 업로드해주세요", "error");
      return;
    }
    if (settings.dates.length === 0) {
      toast.show("경기 날짜가 없습니다. Step 1에서 날짜를 추가해주세요", "error");
      return;
    }
    const r = assignParticipants(participants, settings);
    setResult(r);
    toast.show(
      `자동 배정 완료 — 배정 ${r.summary.assigned} / 미배정 ${r.summary.unassigned}`,
      "success"
    );
  };

  const sum = result?.summary;

  // 그룹별 충원 현황
  const groupFill: Record<string, { assigned: number; capacity: number; label: string }> = {};
  if (result) {
    settings.dates.forEach((d) => {
      (settings.groupsByDate[d] ?? []).forEach((g) => {
        const key = `${d}::${g.groupNumber}`;
        const cap = g.teamCount * settings.maxPlayersPerTeam;
        const assigned = result.assignments.filter(
          (a) => a.date === d && a.groupNumber === g.groupNumber
        ).length;
        groupFill[key] = {
          assigned,
          capacity: cap,
          label: `${d.slice(5)} · ${g.groupName} (${g.startTime})`,
        };
      });
    });
  }

  return (
    <Card title="자동 배정 실행">
      <div className="flex items-center gap-3 mb-3 flex-wrap">
        <Button size="lg" onClick={run}>
          ▶ 자동 배정 실행
        </Button>
        <span className="text-sm text-slate-500">
          참가자 {participants.length}명 · 날짜 {settings.dates.length}일 · 그룹{" "}
          {settings.groupCount}개
        </span>
        {result && onGoNext && (
          <Button variant="secondary" onClick={onGoNext}>
            대진표 보기 →
          </Button>
        )}
      </div>

      {sum && (
        <div className="grid grid-cols-5 gap-3 mt-4">
          <SumCard label="총 참가자" value={sum.total} color="slate" />
          <SumCard label="배정 완료" value={sum.assigned} color="emerald" />
          <SumCard label="미배정" value={sum.unassigned} color="amber" />
          <SumCard label="오류 데이터" value={sum.invalid} color="red" />
          <SumCard label="희망조건 미반영" value={sum.preferenceUnmatched} color="yellow" />
        </div>
      )}

      {result && Object.keys(groupFill).length > 0 && (
        <div className="mt-5">
          <div className="text-sm font-semibold text-slate-700 mb-2">그룹별 충원 현황</div>
          <div className="grid grid-cols-2 gap-3">
            {Object.entries(groupFill).map(([key, v]) => {
              const pct = v.capacity === 0 ? 0 : Math.round((v.assigned / v.capacity) * 100);
              const color =
                pct >= 100
                  ? "bg-emerald-600"
                  : pct >= 80
                  ? "bg-emerald-500"
                  : pct >= 50
                  ? "bg-amber-500"
                  : "bg-slate-400";
              return (
                <div
                  key={key}
                  className="border border-slate-200 rounded-lg p-3 bg-white flex items-center gap-3"
                >
                  <div className="text-xs font-semibold text-slate-700 w-40">{v.label}</div>
                  <div className="flex-1">
                    <div className="progress-track">
                      <div
                        className={`progress-fill ${color}`}
                        style={{ width: pct + "%" }}
                      />
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-slate-700 tabular-nums w-24 text-right">
                    {v.assigned} / {v.capacity} ({pct}%)
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {result && (result.warnings?.length ?? 0) > 0 && (
        <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
          <div className="font-semibold text-amber-800 text-sm mb-1">
            경고 ({result.warnings.length})
          </div>
          <ul className="text-xs text-amber-900 list-disc ml-5 max-h-40 overflow-auto">
            {result.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
