// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface GetMeOutput {
  fullName: string;
  isStaff: boolean;
  isAdmin: boolean;
  pupilId: string | null;
  children: {
    id: string;
    firstName: string;
    lastName: string;
    yearGroup: string | null;
  }[];
}
/** Who is signed in, what they may do, and the pupils linked to them. */
export function getMe(): Promise<GetMeOutput> {
  return api.get<GetMeOutput>(`/api/public/me`);
}

export interface GetPupilSummaryInput {
  pupilId: string;
}
export interface GetPupilSummaryOutput {
  id: string;
  firstName: string;
  lastName: string;
  yearGroup: string | null;
  house: string | null;
  positivePoints: number;
  attendancePercent: number | null;
  sessionsMarked: number;
  pendingDetentions: {
    id: string;
    date: string;
    reason: string | null;
  }[];
  timetable: {
    id: string;
    dayOfWeek: number;
    period: number;
    classCode: string;
    subject: string;
    room: string | null;
  }[];
}
/** A pupil's positives, attendance, detentions to sit and weekly timetable. */
export function getPupilSummary(input: GetPupilSummaryInput): Promise<GetPupilSummaryOutput> {
  const { pupilId, ...rest } = input;
  return api.get<GetPupilSummaryOutput>(`/api/public/pupils/${encodeURIComponent(String(pupilId))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetRegisterInput {
  classId: string;
  date: string;
  period: number;
}
export interface GetRegisterOutput {
  classCode: string;
  subject: string;
  room: string | null;
  submitted: boolean;
  pupils: {
    id: string;
    firstName: string;
    lastName: string;
    mark: string | null;
    lateMinutes: number;
    hasDetention: boolean;
    medicalNotes: string | null;
    codes: {
      code: string;
      label: string;
    }[];
  }[];
}
/** One class's register for one lesson: pupils, their marks and whether it is locked. */
export function getRegister(input: GetRegisterInput): Promise<GetRegisterOutput> {
  const { classId, ...rest } = input;
  return api.get<GetRegisterOutput>(`/api/public/registers/${encodeURIComponent(String(classId))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ListClassesOutput {
  classes: {
    id: string;
    code: string;
    subject: string;
    room: string | null;
    yearGroup: string | null;
    mine: boolean;
  }[];
}
/** Classes the caller may see, their own first. */
export function listClasses(): Promise<ListClassesOutput> {
  return api.get<ListClassesOutput>(`/api/public/classes`);
}

export interface ListLessonsInput {
  date: string;
}
export interface ListLessonsOutput {
  lessons: {
    id: string;
    classId: string;
    classCode: string;
    subject: string;
    room: string | null;
    period: number;
    submitted: boolean;
  }[];
}
/** The caller's own timetabled lessons on one date, and whether each register is submitted. */
export function listLessons(input: ListLessonsInput): Promise<ListLessonsOutput> {
  return api.get<ListLessonsOutput>(`/api/public/lessons` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface SaveRegisterInput {
  classId: string;
  date: string;
  period: number;
  /**
   * @minItems 1
   * @maxItems 200
   */
  marks: {
    pupilId: string;
    mark: "/" | "\\" | "L" | "N" | "I" | "M" | "C" | "E";
    lateMinutes?: number;
  }[];
}
export interface SaveRegisterOutput {
  saved: number;
  submitted: boolean;
}
/** Saves one lesson's marks and submits it, which locks it until an admin unsubmits. */
export function saveRegister(input: SaveRegisterInput): Promise<SaveRegisterOutput> {
  const { classId, ...rest } = input;
  return api.put<SaveRegisterOutput>(`/api/public/registers/${encodeURIComponent(String(classId))}`, rest);
}
