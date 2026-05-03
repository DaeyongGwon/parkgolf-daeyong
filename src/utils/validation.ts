import type { Participant } from "../types";
import { geocode } from "./distance";

/** 참가자 배열을 검증하고 errors 배열을 부착해 반환. 원본 변형하지 않음. */
export function validateParticipants(participants: Participant[]): Participant[] {
  const phoneCount: Record<string, number> = {};
  const dupKey: Record<string, number> = {};
  participants.forEach((p) => {
    if (p.phone) phoneCount[p.phone] = (phoneCount[p.phone] ?? 0) + 1;
    const k = (p.name ?? "") + "|" + (p.phone ?? "");
    if (p.name && p.phone) dupKey[k] = (dupKey[k] ?? 0) + 1;
  });

  return participants.map((p) => {
    const errors: string[] = [];
    if (!p.name) errors.push("이름 누락");
    if (!p.phone) errors.push("전화번호 누락");
    if (!p.gender) errors.push("성별 누락");
    if (!p.address) errors.push("주소 누락");
    if (p.preferredDate && !/^\d{4}-\d{2}-\d{2}$/.test(p.preferredDate))
      errors.push("희망날짜 형식 오류");
    if (p.phone && (phoneCount[p.phone] ?? 0) > 1) errors.push("중복 전화번호");
    const dk = (p.name ?? "") + "|" + (p.phone ?? "");
    if (p.name && p.phone && (dupKey[dk] ?? 0) > 1) errors.push("동일 이름+전화번호 중복");
    if (p.address && !geocode(p.address)) errors.push("주소 거리 계산 실패");
    return { ...p, errors };
  });
}
