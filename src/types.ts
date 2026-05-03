export type Gender = "남" | "여" | "";

export interface Participant {
  id: string;
  name: string;
  phone: string;
  gender: Gender;
  address: string;
  region?: string;
  preferredDate?: string;
  preferredGroup?: string;
  note?: string;
  distanceKm?: number | null;
  distanceScore?: number;
  errors?: string[];
  /** 자동 배정 후, 희망조건이 그대로 반영되었는지 */
  preferenceMatched?: boolean;
}

export interface GroupSetting {
  /** 1 ~ 4 */
  groupNumber: number;
  groupName: string;
  /** "HH:MM" */
  startTime: string;
  /** 그룹별 조 수 (기본 18) */
  teamCount: number;
}

export type GenderMode = "separate" | "mixed";

export interface TournamentSettings {
  tournamentName: string;
  venueName: string;
  venueAddress: string;
  /** "YYYY-MM-DD"[] */
  dates: string[];
  /** 1 ~ 4 */
  groupCount: number;
  /** 날짜별 그룹 설정 */
  groupsByDate: Record<string, GroupSetting[]>;
  minPlayersPerTeam: number;
  maxPlayersPerTeam: number;
  genderMode: GenderMode;
}

export interface Assignment {
  participantId: string;
  date: string;
  groupNumber: number;
  groupName: string;
  startTime: string;
  teamNumber: number;
  preferenceMatched: boolean;
  warnings: string[];
}

export interface AssignmentSummary {
  total: number;
  assigned: number;
  unassigned: number;
  invalid: number;
  preferenceUnmatched: number;
}

export interface AssignmentResult {
  assignments: Assignment[];
  unassignedParticipants: Participant[];
  invalidParticipants: Participant[];
  warnings: string[];
  summary: AssignmentSummary;
  validatedParticipants: Participant[];
}
