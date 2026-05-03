import { useEffect, useMemo, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import type {
  AssignmentResult as AR,
  Gender,
  Participant,
  TournamentSettings,
} from "../types";
import { distanceService } from "../utils/distance";
import { validateParticipants } from "../utils/validation";
import Card from "./ui/Card";
import Button from "./ui/Button";
import Field from "./ui/Field";
import { useToast } from "./ui/Toast";

interface Props {
  participants: Participant[];
  setParticipants: Dispatch<SetStateAction<Participant[]>>;
  settings: TournamentSettings;
  result: AR | null;
  setResult: Dispatch<SetStateAction<AR | null>>;
}

interface RowView {
  participantId: string;
  date: string;
  groupNumber: number | "";
  groupName: string;
  startTime: string;
  teamNumber: number | "";
  preferenceMatched: boolean;
  name: string;
  phone: string;
  gender: Gender;
  address: string;
  region: string;
  distanceKm?: number | null;
  preferredDate?: string;
  preferredGroup?: string;
  note?: string;
  errors?: string[];
  _kind: "assigned" | "unassigned" | "invalid";
}

/* -------- Editable cell components -------- */

interface EditableTextProps {
  value: string | undefined;
  onCommit: (v: string) => void;
  type?: "text" | "tel" | "date";
  highlight?: string;
  placeholder?: string;
  className?: string;
}

function EditableText({
  value,
  onCommit,
  type = "text",
  highlight = "",
  placeholder,
  className = "",
}: EditableTextProps) {
  const [v, setV] = useState(value ?? "");
  useEffect(() => setV(value ?? ""), [value]);
  const isMatched =
    !!highlight && (v ?? "").toLowerCase().includes(highlight.toLowerCase());
  return (
    <input
      type={type}
      placeholder={placeholder}
      className={`bg-transparent border border-transparent rounded px-1.5 py-0.5 outline-none text-sm w-full hover:bg-yellow-50/70 focus:bg-white focus:border-emerald-500 ${
        isMatched ? "bg-yellow-100/80" : ""
      } ${className}`}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => {
        if (v !== (value ?? "")) onCommit(v);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "Escape") {
          setV(value ?? "");
          (e.target as HTMLInputElement).blur();
        }
      }}
    />
  );
}

function EditableGender({
  value,
  onCommit,
}: {
  value: Gender;
  onCommit: (v: Gender) => void;
}) {
  return (
    <select
      className="bg-transparent border border-transparent hover:bg-yellow-50/70 focus:bg-white focus:border-emerald-500 rounded px-1 py-0.5 outline-none text-xs"
      value={value || ""}
      onChange={(e) => onCommit(e.target.value as Gender)}
    >
      <option value="">-</option>
      <option value="남">남</option>
      <option value="여">여</option>
    </select>
  );
}

/* -------- Main component -------- */

export default function AssignmentResult({
  participants,
  setParticipants,
  settings,
  result,
  setResult,
}: Props) {
  const toast = useToast();
  const [filter, setFilter] = useState({
    date: "",
    group: "",
    gender: "",
    team: "",
    search: "",
    showUnassigned: false,
    showInvalid: false,
    showPrefUnmatched: false,
  });
  const [editingId, setEditingId] = useState<string | null>(null);

  // 마스터(participants)를 우선으로 하는 pmap — 편집된 데이터가 즉시 반영됨
  const pmap = useMemo(() => {
    const m: Record<string, Participant> = {};
    result?.unassignedParticipants.forEach((p) => (m[p.id] = p));
    result?.invalidParticipants.forEach((p) => (m[p.id] = p));
    participants.forEach((p) => (m[p.id] = p));
    return m;
  }, [participants, result]);

  if (!result) {
    return (
      <Card title="대진표">
        <div className="text-sm text-slate-500">먼저 자동 배정을 실행해주세요.</div>
      </Card>
    );
  }

  const resolveDistanceKm = (p: Participant): number | null => {
    return p.distanceKm ?? distanceService.distanceKm(p.address, settings.venueAddress);
  };

  /* -------- 인라인 편집 핸들러 -------- */

  const updateParticipant = (id: string, patch: Partial<Participant>) => {
    const newAll = participants.map((p) => (p.id === id ? { ...p, ...patch } : p));
    const validated = validateParticipants(newAll).map((p) => ({
      ...p,
      region: distanceService.regionOf(p.address),
      distanceKm: distanceService.distanceKm(p.address, settings.venueAddress),
    }));
    const updatedP = validated.find((p) => p.id === id);
    if (!updatedP) return;

    setParticipants(validated);

    setResult((prev) => {
      if (!prev) return prev;
      const wasInvalid = prev.invalidParticipants.some((p) => p.id === id);
      const isNowInvalid = (updatedP.errors ?? []).length > 0;

      let newInvalid = prev.invalidParticipants;
      if (wasInvalid && !isNowInvalid) {
        newInvalid = newInvalid.filter((p) => p.id !== id);
      } else if (!wasInvalid && isNowInvalid) {
        newInvalid = [...newInvalid, updatedP];
      } else if (wasInvalid && isNowInvalid) {
        newInvalid = newInvalid.map((p) => (p.id === id ? updatedP : p));
      }
      const newUnassigned = prev.unassignedParticipants.map((p) =>
        p.id === id ? updatedP : p
      );
      // 다른 참가자의 중복여부에도 영향 — 전체 invalid도 재계산
      const allInvalidIds = new Set(validated.filter((p) => (p.errors ?? []).length > 0).map((p) => p.id));
      // 이전 invalid 중 검증 통과한 사람은 제거
      newInvalid = newInvalid.filter((p) => allInvalidIds.has(p.id));
      // 새로 invalid가 된 사람 추가 (현재 assigned 상태인 사람 포함)
      validated.forEach((vp) => {
        if ((vp.errors ?? []).length > 0 && !newInvalid.some((p) => p.id === vp.id)) {
          // 이미 미배정 풀에 있는지 확인 — 미배정 풀에 있더라도 invalid 표기는 동시에 가능
          // 단, assignments에 이미 들어가 있으면 invalid에는 추가하지 않음 (자동배정 중 통과했으므로)
          const isAssigned = prev.assignments.some((a) => a.participantId === vp.id);
          if (!isAssigned) newInvalid = [...newInvalid, vp];
        }
      });

      return {
        ...prev,
        invalidParticipants: newInvalid,
        unassignedParticipants: newUnassigned,
        summary: {
          ...prev.summary,
          invalid: newInvalid.length,
          unassigned: newUnassigned.length,
        },
      };
    });
  };

  /* -------- 이동 / 미배정 / 삭제 -------- */

  const moveParticipant = (
    participantId: string,
    target: {
      unassign?: boolean;
      delete?: boolean;
      date?: string;
      groupNumber?: number;
      teamNumber?: number;
    }
  ) => {
    if (target.delete) {
      // 마스터에서 완전히 제거
      setParticipants((prev) => prev.filter((p) => p.id !== participantId));
      setResult((prev) => {
        if (!prev) return prev;
        const newAssignments = prev.assignments.filter((a) => a.participantId !== participantId);
        const newUnassigned = prev.unassignedParticipants.filter((p) => p.id !== participantId);
        const newInvalid = prev.invalidParticipants.filter((p) => p.id !== participantId);
        return {
          ...prev,
          assignments: newAssignments,
          unassignedParticipants: newUnassigned,
          invalidParticipants: newInvalid,
          summary: {
            ...prev.summary,
            total: prev.summary.total - 1,
            assigned: newAssignments.length,
            unassigned: newUnassigned.length,
            invalid: newInvalid.length,
          },
        };
      });
      toast.show("참가자를 삭제했습니다", "info");
      return;
    }

    setResult((prev) => {
      if (!prev) return prev;
      const newAssignments = prev.assignments.filter((a) => a.participantId !== participantId);
      let newUnassigned = prev.unassignedParticipants.filter((p) => p.id !== participantId);
      let newInvalid = prev.invalidParticipants;

      if (target.unassign) {
        const p = pmap[participantId];
        if (!p) return prev;
        // 이미 미배정이면 토스트만
        const wasAssigned = prev.assignments.some((a) => a.participantId === participantId);
        const wasInvalid = prev.invalidParticipants.some((x) => x.id === participantId);
        const wasUnassigned = prev.unassignedParticipants.some((x) => x.id === participantId);

        if (!wasUnassigned) newUnassigned = [...newUnassigned, p];
        // 오류 풀에서 제거 — 핵심 버그픽스
        newInvalid = newInvalid.filter((x) => x.id !== participantId);

        if (!wasAssigned && !wasInvalid && wasUnassigned) {
          toast.show("이미 미배정 상태입니다", "info");
        } else {
          toast.show("미배정 처리했습니다", "info");
        }

        return {
          ...prev,
          assignments: newAssignments,
          unassignedParticipants: newUnassigned,
          invalidParticipants: newInvalid,
          summary: {
            ...prev.summary,
            assigned: newAssignments.length,
            unassigned: newUnassigned.length,
            invalid: newInvalid.length,
          },
        };
      }

      // 특정 슬롯으로 이동
      const slotMembers = newAssignments.filter(
        (a) =>
          a.date === target.date &&
          a.groupNumber === target.groupNumber &&
          a.teamNumber === target.teamNumber
      ).length;
      if (slotMembers >= settings.maxPlayersPerTeam) {
        toast.show(`해당 조 정원(${settings.maxPlayersPerTeam}명) 초과`, "error");
        return prev;
      }

      const groupSetting = (settings.groupsByDate[target.date!] ?? []).find(
        (g) => g.groupNumber === target.groupNumber
      );
      if (!groupSetting) {
        toast.show("해당 그룹이 존재하지 않습니다", "error");
        return prev;
      }

      if (settings.genderMode === "separate") {
        const teamMembers = newAssignments.filter(
          (a) =>
            a.date === target.date &&
            a.groupNumber === target.groupNumber &&
            a.teamNumber === target.teamNumber
        );
        if (teamMembers.length > 0) {
          const myGender = pmap[participantId]?.gender;
          const otherGender = pmap[teamMembers[0].participantId]?.gender;
          if (myGender && otherGender && myGender !== otherGender) {
            if (!confirm("성별 분리 모드에서 다른 성별 조에 배정합니다. 계속할까요?")) return prev;
          }
        }
      }

      // 오류/미배정 풀에서 제거
      newInvalid = newInvalid.filter((x) => x.id !== participantId);

      newAssignments.push({
        participantId,
        date: target.date!,
        groupNumber: target.groupNumber!,
        groupName: groupSetting.groupName,
        startTime: groupSetting.startTime,
        teamNumber: target.teamNumber!,
        preferenceMatched: false,
        warnings: [],
      });

      toast.show(
        `${pmap[participantId]?.name}님 → ${target.date} ${groupSetting.groupName} ${target.teamNumber}조`,
        "success"
      );
      return {
        ...prev,
        assignments: newAssignments,
        unassignedParticipants: newUnassigned,
        invalidParticipants: newInvalid,
        summary: {
          ...prev.summary,
          assigned: newAssignments.length,
          unassigned: newUnassigned.length,
          invalid: newInvalid.length,
        },
      };
    });
  };

  /* -------- 행 구성 -------- */

  const rows: RowView[] = [];
  const seenIds = new Set<string>();
  result.assignments.forEach((a) => {
    const p = pmap[a.participantId];
    if (!p) return;
    seenIds.add(p.id);
    rows.push({
      participantId: p.id,
      date: a.date,
      groupNumber: a.groupNumber,
      groupName: a.groupName,
      startTime: a.startTime,
      teamNumber: a.teamNumber,
      preferenceMatched: a.preferenceMatched,
      name: p.name,
      phone: p.phone,
      gender: p.gender,
      address: p.address,
      region: p.region || distanceService.regionOf(p.address),
      distanceKm: resolveDistanceKm(p),
      preferredDate: p.preferredDate,
      preferredGroup: p.preferredGroup,
      note: p.note,
      errors: p.errors,
      _kind: "assigned",
    });
  });
  result.unassignedParticipants.forEach((src) => {
    if (seenIds.has(src.id)) return;
    const p = pmap[src.id] ?? src;
    seenIds.add(p.id);
    rows.push({
      participantId: p.id,
      date: "",
      groupNumber: "",
      groupName: "(미배정)",
      startTime: "",
      teamNumber: "",
      preferenceMatched: false,
      name: p.name,
      phone: p.phone,
      gender: p.gender,
      address: p.address,
      region: distanceService.regionOf(p.address),
      distanceKm: resolveDistanceKm(p),
      preferredDate: p.preferredDate,
      preferredGroup: p.preferredGroup,
      note: p.note,
      errors: p.errors,
      _kind: "unassigned",
    });
  });
  result.invalidParticipants.forEach((src) => {
    if (seenIds.has(src.id)) return;
    const p = pmap[src.id] ?? src;
    seenIds.add(p.id);
    rows.push({
      participantId: p.id,
      date: "",
      groupNumber: "",
      groupName: "(오류)",
      startTime: "",
      teamNumber: "",
      preferenceMatched: false,
      name: p.name,
      phone: p.phone,
      gender: p.gender,
      address: p.address,
      region: distanceService.regionOf(p.address),
      distanceKm: resolveDistanceKm(p),
      preferredDate: p.preferredDate,
      preferredGroup: p.preferredGroup,
      note: (p.errors ?? []).join(", "),
      errors: p.errors,
      _kind: "invalid",
    });
  });

  let filtered = rows;
  if (filter.date) filtered = filtered.filter((r) => r.date === filter.date);
  if (filter.group) filtered = filtered.filter((r) => String(r.groupNumber) === filter.group);
  if (filter.gender) filtered = filtered.filter((r) => r.gender === filter.gender);
  if (filter.team) filtered = filtered.filter((r) => String(r.teamNumber) === filter.team);
  if (filter.search) {
    const q = filter.search.toLowerCase();
    filtered = filtered.filter(
      (r) =>
        (r.name || "").toLowerCase().includes(q) ||
        (r.phone || "").includes(q) ||
        (r.address || "").includes(q)
    );
  }
  if (filter.showUnassigned) filtered = filtered.filter((r) => r._kind === "unassigned");
  if (filter.showInvalid) filtered = filtered.filter((r) => r._kind === "invalid");
  if (filter.showPrefUnmatched)
    filtered = filtered.filter(
      (r) => !r.preferenceMatched && (r.preferredDate || r.preferredGroup)
    );

  return (
    <div>
      <Card
        title={
          <span className="flex items-center gap-2">
            <span>필터 / 검색</span>
            <span className="badge bg-slate-100 text-slate-600">{filtered.length}명 표시</span>
          </span>
        }
      >
        <div className="grid grid-cols-12 gap-3 text-sm">
          <div className="col-span-3">
          <Field label="날짜">
            <select
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              value={filter.date}
              onChange={(e) => setFilter((f) => ({ ...f, date: e.target.value }))}
            >
              <option value="">전체</option>
              {settings.dates.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </Field>
          </div>
          <div className="col-span-3">
          <Field label="그룹">
            <select
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              value={filter.group}
              onChange={(e) => setFilter((f) => ({ ...f, group: e.target.value }))}
            >
              <option value="">전체</option>
              {Array.from({ length: settings.groupCount }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}그룹
                </option>
              ))}
            </select>
          </Field>
          </div>
          <div className="col-span-2">
          <Field label="성별">
            <select
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              value={filter.gender}
              onChange={(e) => setFilter((f) => ({ ...f, gender: e.target.value }))}
            >
              <option value="">전체</option>
              <option value="남">남</option>
              <option value="여">여</option>
            </select>
          </Field>
          </div>
          <div className="col-span-2">
          <Field label="조">
            <input
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="예: 5"
              value={filter.team}
              onChange={(e) => setFilter((f) => ({ ...f, team: e.target.value }))}
            />
          </Field>
          </div>
          <div className="col-span-2 flex items-end">
            <Button
              variant="ghost"
              size="md"
              className="w-full"
              onClick={() =>
                setFilter({
                  date: "",
                  group: "",
                  gender: "",
                  team: "",
                  search: "",
                  showUnassigned: false,
                  showInvalid: false,
                  showPrefUnmatched: false,
                })
              }
            >
              필터 초기화
            </Button>
          </div>
          <div className="col-span-4">
          <Field label="검색 (이름/전화/주소)">
            <input
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="홍길동 / 010-... / 강남"
              value={filter.search}
              onChange={(e) => setFilter((f) => ({ ...f, search: e.target.value }))}
            />
          </Field>
          </div>
          <div className="col-span-8 flex items-end gap-2 flex-wrap">
            <label className="filter-chip">
              <input
                type="checkbox"
                checked={filter.showUnassigned}
                onChange={(e) =>
                  setFilter((f) => ({
                    ...f,
                    showUnassigned: e.target.checked,
                    showInvalid: false,
                    showPrefUnmatched: false,
                  }))
                }
              />
              <span>미배정</span>
              <strong className="text-amber-700">{result.unassignedParticipants.length}</strong>
            </label>
            <label className="filter-chip">
              <input
                type="checkbox"
                checked={filter.showInvalid}
                onChange={(e) =>
                  setFilter((f) => ({
                    ...f,
                    showInvalid: e.target.checked,
                    showUnassigned: false,
                    showPrefUnmatched: false,
                  }))
                }
              />
              <span>오류</span>
              <strong className="text-red-700">{result.invalidParticipants.length}</strong>
            </label>
            <label className="filter-chip">
              <input
                type="checkbox"
                checked={filter.showPrefUnmatched}
                onChange={(e) =>
                  setFilter((f) => ({
                    ...f,
                    showPrefUnmatched: e.target.checked,
                    showUnassigned: false,
                    showInvalid: false,
                  }))
                }
              />
              <span>희망 미반영</span>
              <strong className="text-yellow-700">{result.summary.preferenceUnmatched}</strong>
            </label>
          </div>
        </div>
      </Card>

      <Card
        title={
          <span className="flex items-center gap-3">
            <span>대진표 ({filtered.length} / {rows.length})</span>
            <span className="text-xs font-normal text-slate-500">
              우측 수정 버튼으로 참가자 정보를 변경할 수 있습니다
            </span>
          </span>
        }
        action={
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            🖨 인쇄
          </Button>
        }
      >
        <div className="assignment-board border border-slate-200 rounded-xl overflow-hidden">
          <div className="assignment-header">
            <div>배정</div>
            <div>참가자</div>
            <div>희망 / 상태</div>
            <div className="no-print">작업</div>
          </div>
          <div className="scroll-area">
            {filtered.map((r, i) => (
              <div
                key={r.participantId + "_" + i}
                className={`assignment-row ${
                  r._kind === "invalid"
                    ? "assignment-row-error"
                    : r._kind === "unassigned"
                    ? "assignment-row-warn"
                    : ""
                }`}
              >
                <div className="assignment-cell">
                  <div className="font-semibold text-slate-900">
                    {r.date || "미배정"}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-600 whitespace-nowrap">
                    <span className="assignment-pill">{r.groupName || "-"}</span>
                    <span>{r.startTime || "-"}</span>
                    <span className="font-semibold text-emerald-800">
                      {r.teamNumber ? `${r.teamNumber}조` : "-"}
                    </span>
                  </div>
                </div>

                <div className="assignment-cell min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`badge ${
                        r.gender === "여"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-sky-100 text-sky-800"
                      }`}
                    >
                      {r.gender || "성별"}
                    </span>
                    <span className="font-bold text-slate-950 truncate">{r.name || "-"}</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-600 truncate">{r.phone || "-"}</div>
                  <div className="mt-1 text-xs text-slate-500 truncate" title={r.address}>
                    {r.address || "주소 없음"}
                  </div>
                </div>

                <div className="assignment-cell min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {r.preferredDate || r.preferredGroup ? (
                      r.preferenceMatched ? (
                        <span className="badge bg-emerald-100 text-emerald-800">반영</span>
                      ) : (
                        <span className="badge bg-yellow-100 text-yellow-800">미반영</span>
                      )
                    ) : (
                      <span className="badge bg-slate-100 text-slate-600">희망 없음</span>
                    )}
                    {r._kind === "invalid" && (
                      <span className="badge bg-red-100 text-red-800">오류</span>
                    )}
                    {r._kind === "unassigned" && (
                      <span className="badge bg-amber-100 text-amber-800">미배정</span>
                    )}
                  </div>
                  <div className="mt-1 text-xs text-slate-600 truncate">
                    {r.preferredDate || "-"} · {r.preferredGroup || "-"}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 truncate" title={r.note}>
                    {r._kind === "invalid"
                      ? r.note || "오류 확인 필요"
                      : r.note || `거리 ${r.distanceKm != null ? `${r.distanceKm.toFixed(1)}km` : "-"}`}
                  </div>
                </div>

                <div className="assignment-cell no-print">
                  <div className="assignment-actions">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="w-full"
                      onClick={() => setEditingId(r.participantId)}
                    >
                      수정
                    </Button>
                    <MoveCell
                      participantId={r.participantId}
                      kind={r._kind}
                      settings={settings}
                      assignments={result.assignments}
                      pmap={pmap}
                      moveParticipant={moveParticipant}
                    />
                  </div>
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="py-10 text-center text-sm text-slate-400">
                조건에 맞는 참가자가 없습니다
              </div>
            )}
          </div>
        </div>
      </Card>
      {editingId && pmap[editingId] && (
        <ParticipantEditModal
          participant={pmap[editingId]}
          onClose={() => setEditingId(null)}
          onSave={(patch) => {
            updateParticipant(editingId, patch);
            setEditingId(null);
          }}
        />
      )}
    </div>
  );
}

interface ParticipantEditModalProps {
  participant: Participant;
  onClose: () => void;
  onSave: (patch: Partial<Participant>) => void;
}

function ParticipantEditModal({ participant, onClose, onSave }: ParticipantEditModalProps) {
  const [form, setForm] = useState({
    name: participant.name ?? "",
    phone: participant.phone ?? "",
    gender: participant.gender ?? "",
    address: participant.address ?? "",
    preferredDate: participant.preferredDate ?? "",
    preferredGroup: participant.preferredGroup ?? "",
    note: participant.note ?? "",
  });

  useEffect(() => {
    setForm({
      name: participant.name ?? "",
      phone: participant.phone ?? "",
      gender: participant.gender ?? "",
      address: participant.address ?? "",
      preferredDate: participant.preferredDate ?? "",
      preferredGroup: participant.preferredGroup ?? "",
      note: participant.note ?? "",
    });
  }, [participant]);

  const setValue = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-4">
      <div className="w-full max-w-2xl rounded-xl bg-white shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">참가자 정보 수정</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              이름, 전화번호, 성별, 주소, 희망 조건을 한 번에 수정합니다.
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            닫기
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-4 p-5 text-sm">
          <Field label="이름" required>
            <input
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              value={form.name}
              onChange={(e) => setValue("name", e.target.value)}
            />
          </Field>
          <Field label="전화번호" required>
            <input
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              value={form.phone}
              onChange={(e) => setValue("phone", e.target.value)}
            />
          </Field>
          <Field label="성별" required>
            <select
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              value={form.gender}
              onChange={(e) => setValue("gender", e.target.value)}
            >
              <option value="">선택</option>
              <option value="남">남</option>
              <option value="여">여</option>
            </select>
          </Field>
          <Field label="희망그룹">
            <input
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="예: 1그룹"
              value={form.preferredGroup}
              onChange={(e) => setValue("preferredGroup", e.target.value)}
            />
          </Field>
          <Field label="주소" required>
            <input
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              value={form.address}
              onChange={(e) => setValue("address", e.target.value)}
            />
          </Field>
          <Field label="희망날짜">
            <input
              type="date"
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              value={form.preferredDate}
              onChange={(e) => setValue("preferredDate", e.target.value)}
            />
          </Field>
          <div className="col-span-2">
            <Field label="비고">
              <textarea
                className="w-full border border-slate-300 rounded-lg px-3 py-2 min-h-24"
                value={form.note}
                onChange={(e) => setValue("note", e.target.value)}
              />
            </Field>
          </div>
          {(participant.errors ?? []).length > 0 && (
            <div className="col-span-2 rounded-lg bg-red-50 border border-red-100 px-3 py-2 text-xs text-red-700">
              현재 오류: {participant.errors?.join(", ")}
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button
            onClick={() =>
              onSave({
                name: form.name.trim(),
                phone: form.phone.replace(/[\s-]/g, ""),
                gender: form.gender as Gender,
                address: form.address.trim(),
                preferredDate: form.preferredDate,
                preferredGroup: form.preferredGroup.trim(),
                note: form.note.trim(),
              })
            }
          >
            저장
          </Button>
        </div>
      </div>
    </div>
  );
}

interface MoveCellProps {
  participantId: string;
  kind: "assigned" | "unassigned" | "invalid";
  settings: TournamentSettings;
  assignments: AR["assignments"];
  pmap: Record<string, Participant>;
  moveParticipant: (
    id: string,
    target: {
      unassign?: boolean;
      delete?: boolean;
      date?: string;
      groupNumber?: number;
      teamNumber?: number;
    }
  ) => void;
}

function MoveCell({
  participantId,
  kind,
  settings,
  assignments,
  pmap,
  moveParticipant,
}: MoveCellProps) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(settings.dates[0] ?? "");
  const [groupNumber, setGroupNumber] = useState(1);

  const onDelete = () => {
    if (!confirm("이 참가자를 명단에서 완전히 삭제할까요?")) return;
    moveParticipant(participantId, { delete: true });
  };

  if (!open) {
    return (
      <>
        <Button variant="secondary" size="sm" className="w-full" onClick={() => setOpen(true)}>
          조 이동
        </Button>
        {kind !== "unassigned" && (
          <Button
            variant="warning"
            size="sm"
            className="w-full"
            onClick={() => moveParticipant(participantId, { unassign: true })}
          >
            미배정
          </Button>
        )}
        <Button variant="danger" size="sm" className="w-full" onClick={onDelete}>
          삭제
        </Button>
      </>
    );
  }

  const groups = settings.groupsByDate[date] ?? [];
  const activeGroup = groups.find((g) => g.groupNumber === groupNumber) ?? groups[0];
  const teamCount = activeGroup?.teamCount ?? 18;
  const movingParticipant = pmap[participantId];
  const myGender = movingParticipant?.gender;

  const getTeamStatus = (teamNumber: number) => {
    const teamMembers = assignments.filter(
      (a) =>
        a.participantId !== participantId &&
        a.date === date &&
        a.groupNumber === groupNumber &&
        a.teamNumber === teamNumber
    );
    const used = teamMembers.length;
    const remaining = settings.maxPlayersPerTeam - used;
    const isFull = remaining <= 0;
    const hasGenderConflict =
      settings.genderMode === "separate" &&
      !!myGender &&
      teamMembers.some((a) => {
        const otherGender = pmap[a.participantId]?.gender;
        return !!otherGender && otherGender !== myGender;
      });

    return { used, remaining, isFull, hasGenderConflict };
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-4">
      <div className="w-full max-w-5xl rounded-xl bg-white shadow-2xl border border-slate-200">
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">조 이동하기</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {movingParticipant?.name || "참가자"}님을 이동할 조를 선택하세요. 꽉 찬 조는 정원 초과로 표시됩니다.
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
            닫기
          </Button>
        </div>

        <div className="grid grid-cols-4 gap-3 border-b border-slate-100 px-5 py-4 text-sm">
          <Field label="날짜">
            <select
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              value={date}
              onChange={(e) => {
                const nextDate = e.target.value;
                const nextGroups = settings.groupsByDate[nextDate] ?? [];
                setDate(nextDate);
                setGroupNumber(nextGroups[0]?.groupNumber ?? 1);
              }}
            >
              {settings.dates.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </Field>
          <Field label="그룹">
            <select
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              value={groupNumber}
              onChange={(e) => setGroupNumber(parseInt(e.target.value))}
            >
              {groups.map((g) => (
                <option key={g.groupNumber} value={g.groupNumber}>
                  {g.groupName} ({g.startTime})
                </option>
              ))}
            </select>
          </Field>
          <div className="col-span-2 flex items-end gap-2 text-xs text-slate-600">
            <span className="badge bg-emerald-100 text-emerald-800">빈자리 있음</span>
            <span className="badge bg-red-100 text-red-800">정원 초과</span>
            <span className="badge bg-yellow-100 text-yellow-800">성별 충돌</span>
          </div>
        </div>

        <div className="max-h-[62vh] overflow-y-auto p-5">
          <div className="grid grid-cols-6 gap-2">
            {Array.from({ length: teamCount }, (_, i) => i + 1).map((teamNumber) => {
              const status = getTeamStatus(teamNumber);
              const label = status.isFull
                ? "정원 초과"
                : `${Math.max(status.remaining, 0)} / ${settings.maxPlayersPerTeam} 자리`;
              return (
                <button
                  key={teamNumber}
                  type="button"
                  disabled={status.isFull}
                  onClick={() => {
                    moveParticipant(participantId, { date, groupNumber, teamNumber });
                    setOpen(false);
                  }}
                  className={`rounded-lg border px-3 py-3 text-left transition disabled:cursor-not-allowed ${
                    status.isFull
                      ? "border-red-200 bg-red-50 text-red-800"
                      : status.hasGenderConflict
                      ? "border-yellow-200 bg-yellow-50 text-yellow-900 hover:bg-yellow-100"
                      : "border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                  }`}
                >
                  <div className="font-bold text-sm">
                    {groupNumber}그룹 {teamNumber}조
                  </div>
                  <div className="mt-1 text-xs">
                    {status.used} / {settings.maxPlayersPerTeam}명
                  </div>
                  <div className="mt-1 text-xs font-semibold">{label}</div>
                  {status.hasGenderConflict && (
                    <div className="mt-1 text-[11px] font-semibold text-yellow-700">
                      성별 충돌
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 px-5 py-4">
          <Button variant="secondary" onClick={() => setOpen(false)}>
            취소
          </Button>
        </div>
      </div>
    </div>
  );
}
