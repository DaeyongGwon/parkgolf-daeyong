import type {
  Assignment,
  AssignmentResult,
  Participant,
  TournamentSettings,
} from "../types";
import { distanceService } from "./distance";
import { validateParticipants } from "./validation";

interface GroupSlot {
  date: string;
  groupNumber: number;
  groupName: string;
  startTime: string;
  teamCount: number;
  capacity: number;
  members: Participant[];
}

/**
 * 자동 배정 알고리즘
 * 1) 검증 → 2) 거리점수 → 3) 우선순위 분류
 * 4~7) 1~4순위 슬롯 채우기
 * 8) 그룹 안에서 조 편성 (성별 모드 반영)
 * 9) 인원 검증/경고 생성
 */
export function assignParticipants(
  rawParticipants: Participant[],
  settings: TournamentSettings
): AssignmentResult {
  const warnings: string[] = [];
  const validated = validateParticipants(rawParticipants);
  const valid = validated.filter((p) => (p.errors ?? []).length === 0).map((p) => ({ ...p }));
  const invalid = validated.filter((p) => (p.errors ?? []).length > 0);

  // 거리/지역 부착
  valid.forEach((p) => {
    p.distanceKm = distanceService.distanceKm(p.address, settings.venueAddress);
    p.region = distanceService.regionOf(p.address);
  });

  // 그룹 슬롯 구성
  const groupSlots: GroupSlot[] = [];
  settings.dates.forEach((date) => {
    const groups = (settings.groupsByDate[date] ?? [])
      .slice()
      .sort((a, b) => a.groupNumber - b.groupNumber);
    groups.forEach((g) => {
      groupSlots.push({
        date,
        groupNumber: g.groupNumber,
        groupName: g.groupName,
        startTime: g.startTime,
        teamCount: g.teamCount,
        capacity: g.teamCount * settings.maxPlayersPerTeam,
        members: [],
      });
    });
  });

  const findSlot = (date: string, groupNumber: number) =>
    groupSlots.find((s) => s.date === date && s.groupNumber === groupNumber);

  function tryPlace(slot: GroupSlot | undefined, p: Participant, matched: boolean): boolean {
    if (!slot) return false;
    if (slot.members.length >= slot.capacity) return false;
    p.preferenceMatched = matched;
    slot.members.push(p);
    return true;
  }

  function resolveGroupNumber(date: string, prefGroup: string): number | null {
    const groups = settings.groupsByDate[date] ?? [];
    const s = String(prefGroup).trim();
    const num = parseInt(s.replace(/[^0-9]/g, ""), 10);
    if (!isNaN(num)) {
      const g = groups.find((g) => g.groupNumber === num);
      if (g) return g.groupNumber;
    }
    const byName = groups.find((g) => g.groupName === s || s.indexOf(g.groupName) >= 0);
    if (byName) return byName.groupNumber;
    const byTime = groups.find((g) => g.startTime === s);
    if (byTime) return byTime.groupNumber;
    return null;
  }

  // 우선순위 분류
  const cat1: Participant[] = [];
  const cat2: Participant[] = [];
  const cat3: Participant[] = [];
  const cat4: Participant[] = [];
  valid.forEach((p) => {
    const hasD = !!p.preferredDate && settings.dates.includes(p.preferredDate);
    const hasG = !!p.preferredGroup;
    if (hasD && hasG) cat1.push(p);
    else if (hasD) cat2.push(p);
    else if (hasG) cat3.push(p);
    else cat4.push(p);
  });

  // 1순위: 희망날짜+희망그룹
  cat1.forEach((p) => {
    const gNum = resolveGroupNumber(p.preferredDate!, p.preferredGroup!);
    let placed = false;
    if (gNum != null) {
      const slot = findSlot(p.preferredDate!, gNum);
      if (tryPlace(slot, p, true)) placed = true;
      else {
        for (let d = 1; d <= 3 && !placed; d++) {
          if (tryPlace(findSlot(p.preferredDate!, gNum - d), p, false)) {
            placed = true;
            break;
          }
          if (tryPlace(findSlot(p.preferredDate!, gNum + d), p, false)) {
            placed = true;
            break;
          }
        }
      }
    }
    if (!placed) {
      const slot = groupSlots.find(
        (s) => s.date === p.preferredDate && s.members.length < s.capacity
      );
      if (slot && tryPlace(slot, p, false)) placed = true;
    }
    if (!placed) (p as any)._unassigned = true;
  });

  // 2순위: 희망날짜만 → 거리순으로 가까운 사람부터 앞 그룹
  const cat2Sorted = cat2.slice().sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
  cat2Sorted.forEach((p) => {
    const slots = groupSlots
      .filter((s) => s.date === p.preferredDate && s.members.length < s.capacity)
      .sort((a, b) => a.groupNumber - b.groupNumber);
    if (slots.length === 0) return ((p as any)._unassigned = true);
    if (!tryPlace(slots[0], p, true)) (p as any)._unassigned = true;
  });

  // 3순위: 희망그룹만 → 날짜별 정원 균형 고려
  cat3.forEach((p) => {
    let bestSlot: GroupSlot | null = null;
    let bestScore = -1;
    settings.dates.forEach((date) => {
      const gNum = resolveGroupNumber(date, p.preferredGroup!);
      if (gNum == null) return;
      const slot = findSlot(date, gNum);
      if (!slot || slot.members.length >= slot.capacity) return;
      const score = slot.capacity - slot.members.length;
      if (score > bestScore) {
        bestScore = score;
        bestSlot = slot;
      }
    });
    if (bestSlot) tryPlace(bestSlot, p, true);
    else (p as any)._unassigned = true;
  });

  // 4순위: 희망 없음 → 거리순 (가까운 사람이 앞 그룹)
  const cat4Sorted = cat4.slice().sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
  cat4Sorted.forEach((p) => {
    const sorted = groupSlots
      .slice()
      .filter((s) => s.members.length < s.capacity)
      .sort((a, b) => {
        if (a.groupNumber !== b.groupNumber) return a.groupNumber - b.groupNumber;
        return a.date < b.date ? -1 : 1;
      });
    if (sorted.length === 0) return ((p as any)._unassigned = true);
    tryPlace(sorted[0], p, false);
  });

  const unassigned: Participant[] = valid.filter((p) => (p as any)._unassigned);

  // 그룹 안에서 조 편성
  const assignments: Assignment[] = [];

  function makeTeams(list: Participant[], teamCount: number): Participant[][] {
    const total = list.length;
    if (total === 0) return [];
    const targetMin = settings.minPlayersPerTeam;
    const targetMax = settings.maxPlayersPerTeam;

    let bestX = -1,
      bestY = -1;
    for (let x = 0; x <= teamCount; x++) {
      const rem = total - 4 * x;
      if (rem < 0) break;
      if (rem % 3 === 0) {
        const y = rem / 3;
        if (x + y <= teamCount) {
          if (x > bestX) {
            bestX = x;
            bestY = y;
          }
        }
      }
    }
    if (bestX < 0) {
      let x = Math.min(teamCount, Math.floor(total / targetMax));
      let placed = x * targetMax;
      let remCount = total - placed;
      while (remCount > 0 && remCount < targetMin && x > 0) {
        x -= 1;
        placed -= targetMax;
        remCount = total - placed;
      }
      bestX = x;
      bestY = remCount >= targetMin ? Math.ceil(remCount / targetMin) : 0;
    }

    const result: Participant[][] = [];
    const remaining = list.slice();
    for (let i = 0; i < bestX; i++) result.push(remaining.splice(0, 4));
    for (let i = 0; i < bestY; i++) result.push(remaining.splice(0, 3));
    while (remaining.length > 0) {
      let placed = false;
      for (const t of result) {
        if (t.length < 4) {
          t.push(remaining.shift()!);
          placed = true;
          break;
        }
      }
      if (!placed) break;
    }
    remaining.forEach((p) => {
      (p as any)._unassigned = true;
      unassigned.push(p);
    });
    return result;
  }

  groupSlots.forEach((slot) => {
    const members = slot.members.slice();
    const teams: Participant[][] = [];

    if (settings.genderMode === "separate") {
      const males = members.filter((m) => m.gender === "남");
      const females = members.filter((m) => m.gender === "여");
      const totalTeams = slot.teamCount;
      const ratio =
        males.length + females.length === 0 ? 0 : males.length / (males.length + females.length);
      let mTeams = Math.round(totalTeams * ratio);
      let fTeams = totalTeams - mTeams;
      if (males.length === 0) {
        mTeams = 0;
        fTeams = totalTeams;
      }
      if (females.length === 0) {
        fTeams = 0;
        mTeams = totalTeams;
      }
      makeTeams(males, mTeams).forEach((t) => teams.push(t));
      makeTeams(females, fTeams).forEach((t) => teams.push(t));
    } else {
      makeTeams(members, slot.teamCount).forEach((t) => teams.push(t));
    }

    teams.forEach((team, idx) => {
      const teamNumber = idx + 1;
      team.forEach((p) => {
        if ((p as any)._unassigned) return;
        assignments.push({
          participantId: p.id,
          date: slot.date,
          groupNumber: slot.groupNumber,
          groupName: slot.groupName,
          startTime: slot.startTime,
          teamNumber,
          preferenceMatched: !!p.preferenceMatched,
          warnings: [],
        });
      });
    });

    teams.forEach((team, idx) => {
      if (team.length < settings.minPlayersPerTeam)
        warnings.push(
          `${slot.date} ${slot.groupName} ${idx + 1}조 인원 ${team.length}명 (최소 ${settings.minPlayersPerTeam} 미달)`
        );
      if (team.length > settings.maxPlayersPerTeam)
        warnings.push(
          `${slot.date} ${slot.groupName} ${idx + 1}조 인원 ${team.length}명 (최대 ${settings.maxPlayersPerTeam} 초과)`
        );
    });
  });

  const summary = {
    total: rawParticipants.length,
    assigned: assignments.length,
    unassigned: unassigned.length,
    invalid: invalid.length,
    preferenceUnmatched: valid.filter(
      (p) => !p.preferenceMatched && (p.preferredDate || p.preferredGroup)
    ).length,
  };

  return {
    assignments,
    unassignedParticipants: unassigned,
    invalidParticipants: invalid,
    warnings,
    summary,
    validatedParticipants: validated,
  };
}
