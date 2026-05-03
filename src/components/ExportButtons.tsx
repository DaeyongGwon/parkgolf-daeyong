import type { AssignmentResult, Participant, TournamentSettings } from "../types";
import { downloadOpsExcel, downloadPublicExcel } from "../utils/excel";
import Card from "./ui/Card";
import Button from "./ui/Button";
import { useToast } from "./ui/Toast";

interface Props {
  participants: Participant[];
  settings: TournamentSettings;
  result: AssignmentResult | null;
}

export default function ExportButtons({ participants, settings, result }: Props) {
  const toast = useToast();

  if (!result) {
    return (
      <Card title="엑셀 다운로드">
        <div className="text-sm text-slate-500">먼저 자동 배정을 실행해주세요.</div>
      </Card>
    );
  }

  return (
    <Card title="엑셀 다운로드">
      <div className="flex gap-3 flex-wrap">
        <Button
          size="lg"
          onClick={() => {
            downloadOpsExcel(participants, settings, result);
            toast.show("운영용 엑셀을 다운로드했습니다", "success");
          }}
        >
          📥 운영용 엑셀 다운로드 (개인정보 포함)
        </Button>
        <Button
          variant="warning"
          size="lg"
          onClick={() => {
            downloadPublicExcel(participants, settings, result);
            toast.show("게시용 엑셀을 다운로드했습니다", "success");
          }}
        >
          📋 게시용 엑셀 다운로드 (개인정보 보호)
        </Button>
      </div>
      <div className="mt-4 text-xs text-slate-500 leading-relaxed">
        <p>· 운영용: 날짜·그룹·조·성별·이름·전화번호·주소·희망날짜·희망그룹·실제배정·비고</p>
        <p>· 게시용: 날짜·그룹·조·성별·이름·지역 (전화번호/상세주소 제외)</p>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        <SumStat label="배정 완료" value={result.summary.assigned} color="emerald" />
        <SumStat label="미배정" value={result.summary.unassigned} color="amber" />
        <SumStat label="오류 데이터" value={result.summary.invalid} color="red" />
      </div>
    </Card>
  );
}

function SumStat({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: "emerald" | "amber" | "red";
}) {
  const colors: Record<typeof color, string> = {
    emerald: "bg-emerald-50 border-emerald-200 text-emerald-900",
    amber: "bg-amber-50 border-amber-200 text-amber-900",
    red: "bg-red-50 border-red-200 text-red-900",
  };
  return (
    <div className={`rounded-lg border px-4 py-3 ${colors[color]}`}>
      <div className="text-xs font-semibold opacity-80">{label}</div>
      <div className="text-2xl font-bold tabular-nums">{value.toLocaleString()}</div>
    </div>
  );
}
