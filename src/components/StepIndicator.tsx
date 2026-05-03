interface Props {
  step: number;
  setStep: (n: number) => void;
  /** 각 단계가 이동 가능한지 (false면 비활성) */
  canGo?: (target: number) => boolean;
}

const STEPS = [
  { id: 1, label: "1. 대회 설정" },
  { id: 2, label: "2. 참가자 업로드" },
  { id: 3, label: "3. 자동 배정" },
  { id: 4, label: "4. 대진표 확인/수정" },
  { id: 5, label: "5. 엑셀 다운로드" },
];

export default function StepIndicator({ step, setStep, canGo }: Props) {
  return (
    <div className="flex items-center gap-2 mb-6 flex-wrap no-print">
      {STEPS.map((s) => {
        const active = step === s.id;
        const done = step > s.id;
        const enabled = canGo ? canGo(s.id) : true;
        return (
          <button
            key={s.id}
            disabled={!enabled}
            onClick={() => setStep(s.id)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold border transition ${
              active
                ? "bg-emerald-700 text-white border-emerald-700 shadow-sm"
                : done
                ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
            } ${!enabled ? "opacity-40 cursor-not-allowed" : ""}`}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
}
