import { useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { Participant, TournamentSettings } from "../types";
import {
  COLUMN_ALIASES,
  parseExcel,
  rowsToParticipants,
  downloadSampleTemplate,
} from "../utils/excel";
import type { Mapping, FieldKey } from "../utils/excel";
import { validateParticipants } from "../utils/validation";
import { generateDummyParticipants } from "../utils/dummy";
import Card from "./ui/Card";
import Button from "./ui/Button";
import { useToast } from "./ui/Toast";

interface Props {
  participants: Participant[];
  setParticipants: Dispatch<SetStateAction<Participant[]>>;
  settings: TournamentSettings;
}

export default function ExcelUpload({ participants, setParticipants, settings }: Props) {
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Mapping>({});
  const [rawRows, setRawRows] = useState<Record<string, unknown>[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const loadDummy = () => {
    const dates =
      settings.dates.length > 0
        ? settings.dates
        : [new Date().toISOString().slice(0, 10)];
    const arr = generateDummyParticipants(150, dates);
    setParticipants(validateParticipants(arr));
    setHeaders([]);
    setMapping({});
    setRawRows([]);
    toast.show("더미 참가자 150명을 생성했습니다", "success");
  };

  const handleFile = async (file: File) => {
    if (!file.name.match(/\.(xlsx|xls|csv)$/i)) {
      toast.show("xlsx/xls/csv 파일만 업로드 가능합니다", "error");
      return;
    }
    try {
      const { rows, headers, mapping } = await parseExcel(file);
      setHeaders(headers);
      setMapping(mapping);
      setRawRows(rows);
      rebuild(rows, mapping);
      toast.show(`${rows.length}명의 참가자를 불러왔습니다`, "success");
    } catch (err) {
      toast.show("엑셀 파싱 실패: " + String(err), "error");
    }
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) handleFile(f);
    if (fileInput.current) fileInput.current.value = ""; // 같은 파일 재선택 가능하게
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) handleFile(f);
  };

  const rebuild = (rows: Record<string, unknown>[], m: Mapping) => {
    setParticipants((prev) => {
      const byPhone = new Map(prev.filter((p) => p.phone).map((p) => [p.phone, p.id]));
      const byNamePhone = new Map(
        prev
          .filter((p) => p.name && p.phone)
          .map((p) => [`${p.name.trim()}::${p.phone}`, p.id])
      );
      const nameCount = prev.reduce<Record<string, number>>((acc, p) => {
        const key = p.name.trim();
        if (key) acc[key] = (acc[key] ?? 0) + 1;
        return acc;
      }, {});
      const byUniqueName = new Map(
        prev
          .filter((p) => p.name.trim() && nameCount[p.name.trim()] === 1)
          .map((p) => [p.name.trim(), p.id])
      );
      const next = rowsToParticipants(rows, m).map((p) => {
        const phoneKey = p.phone;
        const namePhoneKey = `${p.name.trim()}::${p.phone}`;
        const existingId =
          (phoneKey && byPhone.get(phoneKey)) ||
          byNamePhone.get(namePhoneKey) ||
          byUniqueName.get(p.name.trim());
        return existingId ? { ...p, id: existingId } : p;
      });
      return validateParticipants(next);
    });
  };

  const clearList = () => {
    if (!participants.length) return;
    if (!confirm("참가자 목록을 모두 비우시겠습니까?")) return;
    setParticipants([]);
    setHeaders([]);
    setMapping({});
    setRawRows([]);
    toast.show("참가자 목록을 초기화했습니다", "info");
  };

  const errorCount = participants.filter((p) => (p.errors ?? []).length > 0).length;
  const maleCount = participants.filter((p) => p.gender === "남").length;
  const femaleCount = participants.filter((p) => p.gender === "여").length;

  return (
    <Card title="참가자 엑셀 업로드">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`border-2 border-dashed rounded-lg p-8 text-center mb-4 transition cursor-pointer ${
          dragOver
            ? "border-emerald-500 bg-emerald-50"
            : "border-slate-300 bg-slate-50 hover:bg-slate-100"
        }`}
        onClick={() => fileInput.current?.click()}
      >
        <div className="text-4xl mb-2">📄</div>
        <div className="text-sm text-slate-700 font-semibold">
          엑셀 파일을 끌어다 놓거나 클릭해서 업로드 (.xlsx / .xls / .csv)
        </div>
        <input
          ref={fileInput}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={onFile}
        />
      </div>

      <div className="flex gap-2 mb-3 flex-wrap">
        <Button variant="secondary" onClick={downloadSampleTemplate}>
          📋 샘플 양식 다운로드
        </Button>
        <Button variant="warning" onClick={loadDummy}>
          🎲 더미 데이터 150명 생성
        </Button>
        {participants.length > 0 && (
          <Button variant="danger" onClick={clearList}>
            🗑 목록 비우기
          </Button>
        )}
      </div>

      {headers.length > 0 && (
        <div className="bg-slate-50 rounded-lg p-3 mb-3 border border-slate-200">
          <div className="text-sm font-semibold mb-2 text-slate-700">컬럼 매핑 확인</div>
          <div className="grid grid-cols-3 gap-2 text-sm">
            {(Object.keys(COLUMN_ALIASES) as FieldKey[]).map((k) => (
              <div key={k} className="flex items-center gap-2">
                <span className="font-semibold text-slate-700 w-24">{k}:</span>
                <select
                  className="flex-1 border border-slate-300 rounded px-2 py-1 text-sm"
                  value={mapping[k] ?? ""}
                  onChange={(e) => {
                    const m = { ...mapping, [k]: e.target.value };
                    setMapping(m);
                    rebuild(rawRows, m);
                  }}
                >
                  <option value="">(없음)</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {participants.length > 0 && (
        <div>
          <div className="flex gap-2 text-sm mb-2 flex-wrap">
            <span className="badge bg-slate-100 text-slate-800">전체 {participants.length}명</span>
            <span className="badge bg-blue-100 text-blue-800">남 {maleCount}</span>
            <span className="badge bg-pink-100 text-pink-800">여 {femaleCount}</span>
            <span className="badge bg-red-100 text-red-800">오류 {errorCount}건</span>
          </div>
          <div className="scroll-area border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full compact">
              <thead className="sticky top-0">
                <tr>
                  <th>#</th>
                  <th>이름</th>
                  <th>전화</th>
                  <th>성별</th>
                  <th>주소</th>
                  <th>희망날짜</th>
                  <th>희망그룹</th>
                  <th>오류</th>
                </tr>
              </thead>
              <tbody>
                {participants.map((p, i) => (
                  <tr
                    key={p.id}
                    className={`border-t border-slate-100 ${
                      (p.errors ?? []).length ? "bg-red-50" : ""
                    }`}
                  >
                    <td>{i + 1}</td>
                    <td className="font-medium">{p.name}</td>
                    <td>{p.phone}</td>
                    <td>
                      {p.gender === "남" && (
                        <span className="badge bg-blue-100 text-blue-800">남</span>
                      )}
                      {p.gender === "여" && (
                        <span className="badge bg-pink-100 text-pink-800">여</span>
                      )}
                    </td>
                    <td>{p.address}</td>
                    <td>{p.preferredDate}</td>
                    <td>{p.preferredGroup}</td>
                    <td className="text-red-600 text-xs">{(p.errors ?? []).join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Card>
  );
}
