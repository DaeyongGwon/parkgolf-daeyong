import * as XLSX from "xlsx";
import type { Participant, Assignment, AssignmentResult, TournamentSettings } from "../types";
import { distanceService } from "./distance";

export type FieldKey =
  | "name"
  | "phone"
  | "gender"
  | "address"
  | "preferredDate"
  | "preferredGroup"
  | "note";

export const COLUMN_ALIASES: Record<FieldKey, string[]> = {
  name: ["이름", "성명", "참가자명", "참가자"],
  phone: ["전화번호", "연락처", "휴대폰", "휴대전화", "핸드폰"],
  gender: ["성별", "남녀", "구분"],
  address: ["주소", "소재지", "지역"],
  preferredDate: ["희망날짜", "희망일", "경기희망일", "희망일자"],
  preferredGroup: ["희망그룹", "희망조", "희망시간", "희망그룹명"],
  note: ["비고", "메모"],
};

export type Mapping = Partial<Record<FieldKey, string>>;

export function autoMapColumns(headers: string[]): Mapping {
  const map: Mapping = {};
  (Object.keys(COLUMN_ALIASES) as FieldKey[]).forEach((k) => {
    const aliases = COLUMN_ALIASES[k];
    const found = headers.find((h) => aliases.some((a) => String(h).trim() === a));
    if (found) map[k] = found;
  });
  return map;
}

export function normalizeGender(v: unknown): "남" | "여" | "" {
  if (!v) return "";
  const s = String(v).trim();
  if (["남", "M", "m", "남자", "male", "Male"].includes(s)) return "남";
  if (["여", "F", "f", "여자", "female", "Female"].includes(s)) return "여";
  return "" as const;
}

export function normalizePhone(v: unknown): string {
  if (!v) return "";
  return String(v).replace(/[\s-]/g, "");
}

export interface ParseResult {
  rows: Record<string, unknown>[];
  headers: string[];
  mapping: Mapping;
}

export function parseExcel(file: File): Promise<ParseResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target!.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "" });
        if (json.length === 0) return resolve({ rows: [], headers: [], mapping: {} });
        const headers = Object.keys(json[0]);
        const mapping = autoMapColumns(headers);
        resolve({ rows: json, headers, mapping });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

export function rowsToParticipants(
  rows: Record<string, unknown>[],
  mapping: Mapping
): Participant[] {
  return rows.map((r, i) => ({
    id: "p" + i,
    name: String(r[mapping.name ?? ""] ?? "").trim(),
    phone: normalizePhone(r[mapping.phone ?? ""]),
    gender: normalizeGender(r[mapping.gender ?? ""]),
    address: String(r[mapping.address ?? ""] ?? "").trim(),
    preferredDate: String(r[mapping.preferredDate ?? ""] ?? "").trim(),
    preferredGroup: String(r[mapping.preferredGroup ?? ""] ?? "").trim(),
    note: String(r[mapping.note ?? ""] ?? "").trim(),
  }));
}

export function downloadSampleTemplate() {
  const sample = [
    {
      이름: "홍길동",
      전화번호: "010-1234-5678",
      성별: "남",
      주소: "서울 강남구 역삼동",
      희망날짜: "2026-06-06",
      희망그룹: "2그룹",
      비고: "",
    },
    {
      이름: "김영희",
      전화번호: "010-2222-3333",
      성별: "여",
      주소: "경기 성남시 분당구",
      희망날짜: "",
      희망그룹: "1그룹",
      비고: "",
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sample);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "참가자");
  XLSX.writeFile(wb, "참가자_샘플양식.xlsx");
}

export function downloadOpsExcel(
  participants: Participant[],
  settings: TournamentSettings,
  result: AssignmentResult
) {
  const pmap: Record<string, Participant> = {};
  participants.forEach((p) => (pmap[p.id] = p));
  result.unassignedParticipants.forEach((p) => (pmap[p.id] = p));
  result.invalidParticipants.forEach((p) => (pmap[p.id] = p));

  const rows: Record<string, string | number> [] = result.assignments.map((a: Assignment) => {
    const p = pmap[a.participantId];
    return {
      날짜: a.date,
      그룹: a.groupName,
      그룹시간: a.startTime,
      조: a.teamNumber,
      성별: p.gender,
      이름: p.name,
      전화번호: p.phone,
      주소: p.address,
      희망날짜: p.preferredDate ?? "",
      희망그룹: p.preferredGroup ?? "",
      실제배정날짜: a.date,
      실제배정그룹: a.groupName,
      비고:
        (p.note ?? "") +
        (a.preferenceMatched ? "" : p.preferredDate || p.preferredGroup ? " [희망 미반영]" : ""),
    };
  });
  result.unassignedParticipants.forEach((p) =>
    rows.push({
      날짜: "",
      그룹: "(미배정)",
      그룹시간: "",
      조: "",
      성별: p.gender,
      이름: p.name,
      전화번호: p.phone,
      주소: p.address,
      희망날짜: p.preferredDate ?? "",
      희망그룹: p.preferredGroup ?? "",
      실제배정날짜: "",
      실제배정그룹: "",
      비고: "미배정",
    })
  );
  result.invalidParticipants.forEach((p) =>
    rows.push({
      날짜: "",
      그룹: "(오류)",
      그룹시간: "",
      조: "",
      성별: p.gender,
      이름: p.name,
      전화번호: p.phone,
      주소: p.address,
      희망날짜: p.preferredDate ?? "",
      희망그룹: p.preferredGroup ?? "",
      실제배정날짜: "",
      실제배정그룹: "",
      비고: (p.errors ?? []).join(", "),
    })
  );
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "운영용");
  XLSX.writeFile(wb, `${settings.tournamentName || "대회"}_운영용.xlsx`);
}

export function downloadPublicExcel(
  participants: Participant[],
  settings: TournamentSettings,
  result: AssignmentResult
) {
  const pmap: Record<string, Participant> = {};
  participants.forEach((p) => (pmap[p.id] = p));
  const rows = result.assignments.map((a) => {
    const p = pmap[a.participantId];
    return {
      날짜: a.date,
      그룹: a.groupName,
      그룹시간: a.startTime,
      조: a.teamNumber,
      성별: p.gender,
      이름: p.name,
      지역: p.region || distanceService.regionOf(p.address),
    };
  });
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "게시용");
  XLSX.writeFile(wb, `${settings.tournamentName || "대회"}_게시용.xlsx`);
}
