import type { Dispatch, SetStateAction } from "react";
import type { GroupSetting, TournamentSettings as TS } from "../types";
import Card from "./ui/Card";
import Field from "./ui/Field";
import Button from "./ui/Button";
import { useToast } from "./ui/Toast";

interface Props {
  settings: TS;
  setSettings: Dispatch<SetStateAction<TS>>;
}

export function makeDefaultGroups(_date: string, count: number): GroupSetting[] {
  const times = ["08:00", "10:30", "13:00", "15:30"];
  return Array.from({ length: count }, (_, i) => ({
    groupNumber: i + 1,
    groupName: i + 1 + "그룹",
    startTime: times[i] ?? "00:00",
    teamCount: 18,
  }));
}

/** 시작 시간 + 간격(분)을 기반으로 N개 시간을 계산 */
function calcTimes(start: string, intervalMin: number, count: number): string[] {
  const m = /^(\d{1,2}):(\d{2})$/.exec(start);
  if (!m) return [];
  let h = parseInt(m[1], 10);
  let mn = parseInt(m[2], 10);
  const arr: string[] = [];
  for (let i = 0; i < count; i++) {
    arr.push(String(h).padStart(2, "0") + ":" + String(mn).padStart(2, "0"));
    mn += intervalMin;
    while (mn >= 60) {
      mn -= 60;
      h += 1;
    }
  }
  return arr;
}

export default function TournamentSettings({ settings, setSettings }: Props) {
  const toast = useToast();

  const updateGroups = (date: string, groups: GroupSetting[]) =>
    setSettings((s) => ({ ...s, groupsByDate: { ...s.groupsByDate, [date]: groups } }));

  const addDate = () => {
    const today = new Date();
    today.setDate(today.getDate() + 14 + settings.dates.length);
    let ds = today.toISOString().slice(0, 10);
    while (settings.dates.includes(ds)) {
      const nd = new Date(ds);
      nd.setDate(nd.getDate() + 1);
      ds = nd.toISOString().slice(0, 10);
    }
    setSettings((s) => ({
      ...s,
      dates: [...s.dates, ds].sort(),
      groupsByDate: { ...s.groupsByDate, [ds]: makeDefaultGroups(ds, s.groupCount) },
    }));
  };

  const removeDate = (date: string) => {
    if (!confirm(`${date} 일정을 삭제하시겠습니까?`)) return;
    setSettings((s) => {
      const newG = { ...s.groupsByDate };
      delete newG[date];
      return { ...s, dates: s.dates.filter((d) => d !== date), groupsByDate: newG };
    });
    toast.show("날짜를 삭제했습니다", "info");
  };

  const setDate = (oldDate: string, newDate: string) => {
    if (!newDate) return;
    setSettings((s) => {
      const newDates = s.dates.map((d) => (d === oldDate ? newDate : d)).sort();
      const newG = { ...s.groupsByDate };
      newG[newDate] = newG[oldDate];
      if (oldDate !== newDate) delete newG[oldDate];
      return { ...s, dates: newDates, groupsByDate: newG };
    });
  };

  const setGroupCount = (n: number) => {
    setSettings((s) => {
      const newG = { ...s.groupsByDate };
      s.dates.forEach((d) => {
        const cur = newG[d] ?? [];
        if (n > cur.length) {
          const add = makeDefaultGroups(d, n).slice(cur.length);
          newG[d] = [...cur, ...add];
        } else {
          newG[d] = cur.slice(0, n);
        }
      });
      return { ...s, groupCount: n, groupsByDate: newG };
    });
  };

  /** 첫 날짜 그룹 설정을 모든 날짜에 일괄 복사 */
  const applyFirstToAll = () => {
    const first = settings.dates[0];
    if (!first) return;
    const ref = settings.groupsByDate[first] ?? [];
    setSettings((s) => {
      const newG = { ...s.groupsByDate };
      s.dates.forEach((d) => {
        newG[d] = ref.map((g) => ({ ...g }));
      });
      return { ...s, groupsByDate: newG };
    });
    toast.show("모든 날짜에 동일한 그룹 설정을 적용했습니다", "success");
  };

  /** 시작 시간 + 간격으로 그룹 시간 자동 채우기 */
  const autoFillTimes = (date: string, start: string, intervalMin: number) => {
    const groups = settings.groupsByDate[date] ?? [];
    const times = calcTimes(start, intervalMin, groups.length);
    updateGroups(
      date,
      groups.map((g, i) => ({ ...g, startTime: times[i] ?? g.startTime }))
    );
    toast.show(`${date} 시간 자동 채움 (${start}, ${intervalMin}분 간격)`, "success");
  };

  /** 모든 그룹의 조 수를 일괄 변경 */
  const setAllTeamCount = (date: string, n: number) => {
    const groups = (settings.groupsByDate[date] ?? []).map((g) => ({ ...g, teamCount: n }));
    updateGroups(date, groups);
  };

  const totalCapacity =
    settings.dates.reduce((sum, d) => {
      const groups = settings.groupsByDate[d] ?? [];
      return sum + groups.reduce((a, g) => a + g.teamCount * settings.maxPlayersPerTeam, 0);
    }, 0);

  return (
    <div>
      <Card title="대회 기본 정보">
        <div className="grid grid-cols-2 gap-4">
          <Field label="대회명" required>
            <input
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              value={settings.tournamentName}
              onChange={(e) =>
                setSettings((s) => ({ ...s, tournamentName: e.target.value }))
              }
            />
          </Field>
          <Field label="대회 장소명">
            <input
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              value={settings.venueName}
              onChange={(e) => setSettings((s) => ({ ...s, venueName: e.target.value }))}
            />
          </Field>
          <Field label="대회 장소 주소" hint="자동 배정의 거리 기준점이 됩니다" required>
            <input
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              value={settings.venueAddress}
              onChange={(e) => setSettings((s) => ({ ...s, venueAddress: e.target.value }))}
              placeholder="예) 경기 성남시 분당구"
            />
          </Field>
          <Field label="성별 편성 방식">
            <div className="flex gap-3 mt-1">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  checked={settings.genderMode === "separate"}
                  onChange={() => setSettings((s) => ({ ...s, genderMode: "separate" }))}
                />
                남녀 분리 편성
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  checked={settings.genderMode === "mixed"}
                  onChange={() => setSettings((s) => ({ ...s, genderMode: "mixed" }))}
                />
                혼성 허용
              </label>
            </div>
          </Field>
          <Field label="조당 최소 인원">
            <input
              type="number"
              min={2}
              max={6}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              value={settings.minPlayersPerTeam}
              onChange={(e) =>
                setSettings((s) => ({ ...s, minPlayersPerTeam: parseInt(e.target.value) || 3 }))
              }
            />
          </Field>
          <Field label="조당 최대 인원">
            <input
              type="number"
              min={2}
              max={6}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              value={settings.maxPlayersPerTeam}
              onChange={(e) =>
                setSettings((s) => ({ ...s, maxPlayersPerTeam: parseInt(e.target.value) || 4 }))
              }
            />
          </Field>
          <Field label="운영 그룹 수 (1~4)">
            <select
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              value={settings.groupCount}
              onChange={(e) => setGroupCount(parseInt(e.target.value))}
            >
              <option value={1}>1그룹</option>
              <option value={2}>2그룹</option>
              <option value={3}>3그룹</option>
              <option value={4}>4그룹</option>
            </select>
          </Field>
          <Field label="총 수용 가능 인원">
            <div className="px-3 py-2 bg-slate-50 rounded-lg text-sm font-semibold text-slate-700">
              {totalCapacity.toLocaleString()}명
            </div>
          </Field>
        </div>
      </Card>

      <Card
        title="경기 날짜 및 그룹 설정"
        action={
          <div className="flex gap-2">
            {settings.dates.length > 1 && (
              <Button variant="secondary" size="sm" onClick={applyFirstToAll}>
                첫 날짜 → 전체 적용
              </Button>
            )}
            <Button size="sm" onClick={addDate}>
              + 날짜 추가
            </Button>
          </div>
        }
      >
        {settings.dates.length === 0 && (
          <div className="text-sm text-slate-500">날짜를 추가해주세요.</div>
        )}
        {settings.dates.map((date) => (
          <DateRow
            key={date}
            date={date}
            groups={settings.groupsByDate[date] ?? []}
            maxPerTeam={settings.maxPlayersPerTeam}
            onChangeGroups={(g) => updateGroups(date, g)}
            onChangeDate={(d) => setDate(date, d)}
            onRemove={() => removeDate(date)}
            autoFill={(start, interval) => autoFillTimes(date, start, interval)}
            setAllTeamCount={(n) => setAllTeamCount(date, n)}
          />
        ))}
      </Card>
    </div>
  );
}

interface DateRowProps {
  date: string;
  groups: GroupSetting[];
  maxPerTeam: number;
  onChangeGroups: (g: GroupSetting[]) => void;
  onChangeDate: (d: string) => void;
  onRemove: () => void;
  autoFill: (start: string, intervalMin: number) => void;
  setAllTeamCount: (n: number) => void;
}

function DateRow({
  date,
  groups,
  maxPerTeam,
  onChangeGroups,
  onChangeDate,
  onRemove,
  autoFill,
  setAllTeamCount,
}: DateRowProps) {
  const totalGroupCap = groups.reduce((a, g) => a + g.teamCount * maxPerTeam, 0);

  return (
    <div className="border border-slate-200 rounded-lg p-3 mb-3 bg-slate-50/40">
      <div className="flex items-center justify-between mb-2 gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => onChangeDate(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-semibold text-slate-700"
          />
          <span className="text-xs text-slate-500">수용 {totalGroupCap}명</span>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs text-slate-500">시간 자동:</span>
          <input
            id={`start-${date}`}
            type="time"
            defaultValue="08:00"
            className="border border-slate-300 rounded px-2 py-1 text-xs"
          />
          <span className="text-xs text-slate-500">+</span>
          <input
            id={`int-${date}`}
            type="number"
            defaultValue={150}
            className="border border-slate-300 rounded px-2 py-1 text-xs w-16"
          />
          <span className="text-xs text-slate-500">분</span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              const s = (document.getElementById(`start-${date}`) as HTMLInputElement)?.value;
              const i = parseInt(
                (document.getElementById(`int-${date}`) as HTMLInputElement)?.value ?? "150",
                10
              );
              autoFill(s, i);
            }}
          >
            적용
          </Button>
          <span className="mx-1 text-slate-300">|</span>
          <span className="text-xs text-slate-500">조 수 일괄:</span>
          <input
            id={`tc-${date}`}
            type="number"
            defaultValue={18}
            className="border border-slate-300 rounded px-2 py-1 text-xs w-14"
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              const n = parseInt(
                (document.getElementById(`tc-${date}`) as HTMLInputElement)?.value ?? "18",
                10
              );
              setAllTeamCount(n);
            }}
          >
            적용
          </Button>
          <Button variant="danger" size="sm" onClick={onRemove}>
            삭제
          </Button>
        </div>
      </div>
      <table className="w-full compact">
        <thead>
          <tr>
            <th>그룹명</th>
            <th>시간</th>
            <th>조 수</th>
            <th>최대 수용</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g, idx) => (
            <tr key={idx} className="border-t border-slate-100 bg-white">
              <td>
                <input
                  className="border border-slate-300 rounded px-2 py-1 w-28"
                  value={g.groupName}
                  onChange={(e) => {
                    const arr = groups.slice();
                    arr[idx] = { ...arr[idx], groupName: e.target.value };
                    onChangeGroups(arr);
                  }}
                />
              </td>
              <td>
                <input
                  type="time"
                  className="border border-slate-300 rounded px-2 py-1 w-28"
                  value={g.startTime}
                  onChange={(e) => {
                    const arr = groups.slice();
                    arr[idx] = { ...arr[idx], startTime: e.target.value };
                    onChangeGroups(arr);
                  }}
                />
              </td>
              <td>
                <input
                  type="number"
                  min={1}
                  max={50}
                  className="border border-slate-300 rounded px-2 py-1 w-20"
                  value={g.teamCount}
                  onChange={(e) => {
                    const arr = groups.slice();
                    arr[idx] = { ...arr[idx], teamCount: parseInt(e.target.value) || 18 };
                    onChangeGroups(arr);
                  }}
                />
              </td>
              <td className="text-slate-600">{g.teamCount * maxPerTeam}명</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
