import { z } from "zod/v4";

/** Shapes the phone app receives. Column names never reach the phone; map rows to these. */

export const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const SchoolClassDto = z.object({
  id: z.uuid(),
  code: z.string(),
  subject: z.string(),
  room: z.string().nullable(),
  yearGroup: z.string().nullable(),
  mine: z.boolean(),
});

export const PupilCodeDto = z.object({ code: z.string(), label: z.string() });

export const RegisterPupilDto = z.object({
  id: z.uuid(),
  firstName: z.string(),
  lastName: z.string(),
  mark: z.string().nullable(),
  lateMinutes: z.number(),
  hasDetention: z.boolean(),
  medicalNotes: z.string().nullable(),
  codes: z.array(PupilCodeDto),
});

export const TimetableSlotDto = z.object({
  id: z.uuid(),
  dayOfWeek: z.number(),
  period: z.number(),
  classCode: z.string(),
  subject: z.string(),
  room: z.string().nullable(),
});

export const PupilSummaryDto = z.object({
  id: z.uuid(),
  firstName: z.string(),
  lastName: z.string(),
  yearGroup: z.string().nullable(),
  house: z.string().nullable(),
  positivePoints: z.number(),
  attendancePercent: z.number().nullable(),
  sessionsMarked: z.number(),
  pendingDetentions: z.array(z.object({ id: z.uuid(), date: IsoDate, reason: z.string().nullable() })),
  timetable: z.array(TimetableSlotDto),
});

export const LessonDto = z.object({
  id: z.uuid(),
  classId: z.uuid(),
  classCode: z.string(),
  subject: z.string(),
  room: z.string().nullable(),
  period: z.number(),
  submitted: z.boolean(),
});

export const BehaviourEventDto = z.object({
  id: z.uuid(),
  pupilId: z.uuid(),
  pupilName: z.string(),
  house: z.string().nullable().optional(),
  type: z.enum(["Positive", "Negative"]),
  /** Always a whole number above zero; `type` says whether it adds or takes away. */
  points: z.number(),
  category: z.string().nullable(),
  notes: z.string().nullable(),
  createdAt: z.iso.datetime({ offset: true }),
});

export const PupilMatchDto = z.object({
  id: z.uuid(),
  firstName: z.string(),
  lastName: z.string(),
  yearGroup: z.string().nullable(),
});

export const HouseTotalDto = z.object({ house: z.string(), points: z.number() });

export const HomeworkDto = z.object({
  id: z.uuid(),
  classId: z.uuid(),
  classCode: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  issueDate: IsoDate,
  dueDate: IsoDate,
  durationMins: z.number().nullable(),
  maxMarks: z.number().nullable(),
  resourceUrl: z.string().nullable(),
});

export const HomeworkStatus = z.enum(["Pending", "Submitted", "Late", "Graded"]);

export const HomeworkPupilDto = z.object({
  pupilId: z.uuid(),
  firstName: z.string(),
  lastName: z.string(),
  status: HomeworkStatus,
  grade: z.number().nullable(),
  feedback: z.string().nullable(),
});

export const DetentionStatus = z.enum(["Pending", "Attended", "Failed to Attend", "Late", "Rescheduled"]);

/** An after-school detention; the school runs no other kind. */
export const DetentionDto = z.object({
  id: z.uuid(),
  pupilId: z.uuid(),
  pupilName: z.string(),
  yearGroup: z.string().nullable(),
  date: IsoDate,
  status: DetentionStatus,
  reason: z.string().nullable(),
});
