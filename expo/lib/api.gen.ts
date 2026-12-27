// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface CreateHomeworkInput {
  classId: string;
  title: string;
  description?: string;
  issueDate: string;
  dueDate: string;
  durationMins?: number;
  maxMarks?: number;
  resourceUrl?: string;
}
export interface CreateHomeworkOutput {
  id: string;
  classId: string;
  classCode: string;
  title: string;
  description: string | null;
  issueDate: string;
  dueDate: string;
  durationMins: number | null;
  maxMarks: number | null;
  resourceUrl: string | null;
}
/** Sets homework for a class. Staff only. */
export function createHomework(input: CreateHomeworkInput): Promise<CreateHomeworkOutput> {
  return api.post<CreateHomeworkOutput>(`/api/public/homework`, input);
}

export interface GetClassTimetableInput {
  classId: string;
}
export interface GetClassTimetableOutput {
  classCode: string;
  subject: string;
  slots: {
    id: string;
    dayOfWeek: number;
    period: number;
    classCode: string;
    subject: string;
    room: string | null;
  }[];
}
/** One class's weekly lessons, for a caller who may see the class. */
export function getClassTimetable(input: GetClassTimetableInput): Promise<GetClassTimetableOutput> {
  const { classId, ...rest } = input;
  return api.get<GetClassTimetableOutput>(`/api/public/classes/${encodeURIComponent(String(classId))}/timetable` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetDashboardInput {
  date: string;
}
export interface GetDashboardOutput {
  pupilsOnRoll: number;
  classes: number;
  detentionsToday: number;
  marksToday: number;
  presentToday: number;
  houses: {
    house: string;
    points: number;
  }[];
}
/** The school at a glance on one date: counts, attendance marks and the house table. */
export function getDashboard(input: GetDashboardInput): Promise<GetDashboardOutput> {
  return api.get<GetDashboardOutput>(`/api/public/dashboard` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetHomeworkInput {
  id: string;
}
export interface GetHomeworkOutput {
  homework: {
    id: string;
    classId: string;
    classCode: string;
    title: string;
    description: string | null;
    issueDate: string;
    dueDate: string;
    durationMins: number | null;
    maxMarks: number | null;
    resourceUrl: string | null;
  };
  pupils: {
    pupilId: string;
    firstName: string;
    lastName: string;
    status: "Pending" | "Submitted" | "Late" | "Graded" | "__unknown__";
    grade: number | null;
    feedback: string | null;
  }[];
}
/** One piece of homework with the class's pupils and where each one is with it. */
export function getHomework(input: GetHomeworkInput): Promise<GetHomeworkOutput> {
  const { id, ...rest } = input;
  return api.get<GetHomeworkOutput>(`/api/public/homework/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"pupils":{"items":{"props":{"status":{"enum":["Pending","Submitted","Late","Graded"]}}}}}}) as GetHomeworkOutput);
}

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

export interface GetProfileOutput {
  fullName: string;
  email: string | null;
  department: string | null;
  roles: string[];
}
/** The caller's own name, department and roles. */
export function getProfile(): Promise<GetProfileOutput> {
  return api.get<GetProfileOutput>(`/api/public/profile`);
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
  teacherName?: string | null;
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

export interface IssueDetentionInput {
  pupilId: string;
  date: string;
  reason?: string;
}
export interface IssueDetentionOutput {
  id: string;
  pupilId: string;
  pupilName: string;
  yearGroup: string | null;
  date: string;
  status: "Pending" | "Attended" | "Failed to Attend" | "Late" | "Rescheduled" | "__unknown__";
  reason: string | null;
}
/** Puts one pupil in an after-school detention on a day. Staff only. */
export function issueDetention(input: IssueDetentionInput): Promise<IssueDetentionOutput> {
  return api.post<IssueDetentionOutput>(`/api/public/detentions`, input).then((data) => _knownEnums(data, {"props":{"status":{"enum":["Pending","Attended","Failed to Attend","Late","Rescheduled"]}}}) as IssueDetentionOutput);
}

export interface ListBehaviourInput {
  pupilId?: string;
}
export interface ListBehaviourOutput {
  events: {
    id: string;
    pupilId: string;
    pupilName: string;
    house?: string | null;
    type: "Positive" | "Negative" | "__unknown__";
    points: number;
    category: string | null;
    notes: string | null;
    createdAt: string;
  }[];
  houses?: {
    house: string;
    points: number;
  }[];
}
/** The latest praise points and incidents the caller may see, for everyone or one pupil. */
export function listBehaviour(input: ListBehaviourInput = {}): Promise<ListBehaviourOutput> {
  return api.get<ListBehaviourOutput>(`/api/public/behaviour` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"events":{"items":{"props":{"type":{"enum":["Positive","Negative"]}}}}}}) as ListBehaviourOutput);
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

export interface ListDetentionsInput {
  date?: string;
  pupilId?: string;
}
export interface ListDetentionsOutput {
  detentions: {
    id: string;
    pupilId: string;
    pupilName: string;
    yearGroup: string | null;
    date: string;
    status: "Pending" | "Attended" | "Failed to Attend" | "Late" | "Rescheduled" | "__unknown__";
    reason: string | null;
  }[];
}
/** After-school detentions the caller may see, for one day or one pupil, newest first. */
export function listDetentions(input: ListDetentionsInput = {}): Promise<ListDetentionsOutput> {
  return api.get<ListDetentionsOutput>(`/api/public/detentions` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"detentions":{"items":{"props":{"status":{"enum":["Pending","Attended","Failed to Attend","Late","Rescheduled"]}}}}}}) as ListDetentionsOutput);
}

export interface ListHomeworkInput {
  pupilId?: string;
}
export interface ListHomeworkOutput {
  homework: {
    id: string;
    classId: string;
    classCode: string;
    title: string;
    description: string | null;
    issueDate: string;
    dueDate: string;
    durationMins: number | null;
    maxMarks: number | null;
    resourceUrl: string | null;
    mine?: {
      status: "Pending" | "Submitted" | "Late" | "Graded" | "__unknown__";
      grade: number | null;
      feedback: string | null;
    };
  }[];
}
/** Homework the caller may see, soonest due first; with one pupil's progress when a pupil is named. */
export function listHomework(input: ListHomeworkInput = {}): Promise<ListHomeworkOutput> {
  return api.get<ListHomeworkOutput>(`/api/public/homework` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"homework":{"items":{"props":{"mine":{"props":{"status":{"enum":["Pending","Submitted","Late","Graded"]}}}}}}}}) as ListHomeworkOutput);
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

export interface ListMyTimetableOutput {
  slots: {
    id: string;
    dayOfWeek: number;
    period: number;
    classCode: string;
    subject: string;
    room: string | null;
    classId: string;
  }[];
}
/** The weekly lessons of the classes the caller teaches. */
export function listMyTimetable(): Promise<ListMyTimetableOutput> {
  return api.get<ListMyTimetableOutput>(`/api/public/timetable`);
}

export interface LogBehaviourInput {
  pupilId: string;
  type: "Positive" | "Negative";
  points: number;
  category?: string;
  notes?: string;
}
export interface LogBehaviourOutput {
  id: string;
  pupilId: string;
  pupilName: string;
  house?: string | null;
  type: "Positive" | "Negative" | "__unknown__";
  points: number;
  category: string | null;
  notes: string | null;
  createdAt: string;
}
/** Records praise points or an incident for one pupil. Staff only. */
export function logBehaviour(input: LogBehaviourInput): Promise<LogBehaviourOutput> {
  return api.post<LogBehaviourOutput>(`/api/public/behaviour`, input).then((data) => _knownEnums(data, {"props":{"type":{"enum":["Positive","Negative"]}}}) as LogBehaviourOutput);
}

export interface SaveHomeworkProgressInput {
  id: string;
  pupilId: string;
  status: "Pending" | "Submitted" | "Late" | "Graded";
  grade: number | null;
  feedback: string | null;
}
export interface SaveHomeworkProgressOutput {
  pupilId: string;
  status: "Pending" | "Submitted" | "Late" | "Graded" | "__unknown__";
  grade: number | null;
  feedback: string | null;
}
/** Records one pupil's status, grade and feedback for a piece of homework. Staff only. */
export function saveHomeworkProgress(input: SaveHomeworkProgressInput): Promise<SaveHomeworkProgressOutput> {
  const { id, ...rest } = input;
  return api.put<SaveHomeworkProgressOutput>(`/api/public/homework/${encodeURIComponent(String(id))}`, rest).then((data) => _knownEnums(data, {"props":{"status":{"enum":["Pending","Submitted","Late","Graded"]}}}) as SaveHomeworkProgressOutput);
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

export interface SearchPupilsInput {
  query: string;
}
export interface SearchPupilsOutput {
  pupils: {
    id: string;
    firstName: string;
    lastName: string;
    yearGroup: string | null;
  }[];
}
/** Up to 20 pupils the caller may see whose name matches the words typed. */
export function searchPupils(input: SearchPupilsInput): Promise<SearchPupilsOutput> {
  return api.get<SearchPupilsOutput>(`/api/public/pupil-search` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface SetDetentionStatusInput {
  id: string;
  status: "Pending" | "Attended" | "Failed to Attend" | "Late" | "Rescheduled";
}
export interface SetDetentionStatusOutput {
  id: string;
  pupilId: string;
  pupilName: string;
  yearGroup: string | null;
  date: string;
  status: "Pending" | "Attended" | "Failed to Attend" | "Late" | "Rescheduled" | "__unknown__";
  reason: string | null;
}
/** Records whether a pupil attended a detention. Staff only. */
export function setDetentionStatus(input: SetDetentionStatusInput): Promise<SetDetentionStatusOutput> {
  const { id, ...rest } = input;
  return api.patch<SetDetentionStatusOutput>(`/api/public/detentions/${encodeURIComponent(String(id))}`, rest).then((data) => _knownEnums(data, {"props":{"status":{"enum":["Pending","Attended","Failed to Attend","Late","Rescheduled"]}}}) as SetDetentionStatusOutput);
}

export interface UpdateProfileInput {
  fullName: string;
  department?: string;
}
export interface UpdateProfileOutput {
  fullName: string;
  department: string | null;
}
/** Changes the caller's own name and department. */
export function updateProfile(input: UpdateProfileInput): Promise<UpdateProfileOutput> {
  return api.put<UpdateProfileOutput>(`/api/public/profile`, input);
}
