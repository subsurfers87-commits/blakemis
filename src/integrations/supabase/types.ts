export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      alerts: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          kind: string
          message: string | null
          student_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          kind: string
          message?: string | null
          student_id: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          kind?: string
          message?: string | null
          student_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "alerts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_records: {
        Row: {
          class_id: string | null
          created_at: string
          date: string
          id: string
          late_minutes: number
          mark_code: string
          period: number
          recorded_by: string | null
          student_id: string
        }
        ComputedFields: never
        Insert: {
          class_id?: string | null
          created_at?: string
          date: string
          id?: string
          late_minutes?: number
          mark_code: string
          period: number
          recorded_by?: string | null
          student_id: string
        }
        Update: {
          class_id?: string | null
          created_at?: string
          date?: string
          id?: string
          late_minutes?: number
          mark_code?: string
          period?: number
          recorded_by?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      behaviour_events: {
        Row: {
          category: string | null
          class_id: string | null
          created_at: string
          id: string
          logged_by: string | null
          notes: string | null
          points: number
          student_id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          class_id?: string | null
          created_at?: string
          id?: string
          logged_by?: string | null
          notes?: string | null
          points?: number
          student_id: string
          type: string
        }
        Update: {
          category?: string | null
          class_id?: string | null
          created_at?: string
          id?: string
          logged_by?: string | null
          notes?: string | null
          points?: number
          student_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "behaviour_events_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behaviour_events_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      class_enrolments: {
        Row: {
          class_id: string
          id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          id?: string
          student_id: string
        }
        Update: {
          class_id?: string
          id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_enrolments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_enrolments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          class_code: string
          created_at: string
          id: string
          room_num: string | null
          subject: string
          teacher_id: string | null
          year_group: string | null
        }
        ComputedFields: never
        Insert: {
          class_code: string
          created_at?: string
          id?: string
          room_num?: string | null
          subject: string
          teacher_id?: string | null
          year_group?: string | null
        }
        Update: {
          class_code?: string
          created_at?: string
          id?: string
          room_num?: string | null
          subject?: string
          teacher_id?: string | null
          year_group?: string | null
        }
        Relationships: []
      }
      classroom_layouts: {
        Row: {
          created_at: string
          created_by: string | null
          furniture_objects: NonNullable<Json>
          grid_config: NonNullable<Json>
          id: string
          name: string
          room_num: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          furniture_objects?: NonNullable<Json>
          grid_config?: NonNullable<Json>
          id?: string
          name: string
          room_num?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          furniture_objects?: NonNullable<Json>
          grid_config?: NonNullable<Json>
          id?: string
          name?: string
          room_num?: string | null
        }
        Relationships: []
      }
      detentions: {
        Row: {
          created_at: string
          created_by: string | null
          detention_type: string
          escalated_from_id: string | null
          id: string
          reason: string | null
          scheduled_date: string
          status: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          detention_type?: string
          escalated_from_id?: string | null
          id?: string
          reason?: string | null
          scheduled_date: string
          status?: string
          student_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          detention_type?: string
          escalated_from_id?: string | null
          id?: string
          reason?: string | null
          scheduled_date?: string
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "detentions_escalated_from_id_fkey"
            columns: ["escalated_from_id"]
            isOneToOne: false
            referencedRelation: "detentions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "detentions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      homework_assignments: {
        Row: {
          attachment_url: string | null
          class_id: string
          created_at: string
          description: string | null
          due_date: string
          duration_mins: number | null
          id: string
          issue_date: string
          max_marks: number | null
          teacher_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          attachment_url?: string | null
          class_id: string
          created_at?: string
          description?: string | null
          due_date: string
          duration_mins?: number | null
          id?: string
          issue_date?: string
          max_marks?: number | null
          teacher_id?: string | null
          title: string
        }
        Update: {
          attachment_url?: string | null
          class_id?: string
          created_at?: string
          description?: string | null
          due_date?: string
          duration_mins?: number | null
          id?: string
          issue_date?: string
          max_marks?: number | null
          teacher_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "homework_assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      homework_submissions: {
        Row: {
          assignment_id: string
          feedback_notes: string | null
          file_url: string | null
          grade: number | null
          id: string
          status: string
          student_id: string
          submission_date: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          feedback_notes?: string | null
          file_url?: string | null
          grade?: number | null
          id?: string
          status?: string
          student_id: string
          submission_date?: string | null
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          feedback_notes?: string | null
          file_url?: string | null
          grade?: number | null
          id?: string
          status?: string
          student_id?: string
          submission_date?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "homework_submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "homework_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          department: string | null
          email: string | null
          full_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          department?: string | null
          email?: string | null
          full_name?: string
          id: string
        }
        Update: {
          created_at?: string
          department?: string | null
          email?: string | null
          full_name?: string
          id?: string
        }
        Relationships: []
      }
      pupil_logins: {
        Row: {
          password: string
          student_id: string
          updated_at: string
          username: string
        }
        ComputedFields: never
        Insert: {
          password: string
          student_id: string
          updated_at?: string
          username: string
        }
        Update: {
          password?: string
          student_id?: string
          updated_at?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "pupil_logins_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      register_submissions: {
        Row: {
          class_id: string
          date: string
          id: string
          period: number
          submitted_at: string
          submitted_by: string | null
        }
        ComputedFields: never
        Insert: {
          class_id: string
          date: string
          id?: string
          period: number
          submitted_at?: string
          submitted_by?: string | null
        }
        Update: {
          class_id?: string
          date?: string
          id?: string
          period?: number
          submitted_at?: string
          submitted_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "register_submissions_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      seating_assignments: {
        Row: {
          class_id: string
          desk_x: number
          desk_y: number
          id: string
          layout_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          desk_x: number
          desk_y: number
          id?: string
          layout_id: string
          student_id: string
        }
        Update: {
          class_id?: string
          desk_x?: number
          desk_y?: number
          id?: string
          layout_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "seating_assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seating_assignments_layout_id_fkey"
            columns: ["layout_id"]
            isOneToOne: false
            referencedRelation: "classroom_layouts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seating_assignments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      seating_plans: {
        Row: {
          cells: NonNullable<Json>
          class_id: string
          cols: number
          created_at: string
          created_by: string | null
          front_at_top: boolean
          id: string
          name: string
          rows: number
          rules: NonNullable<Json>
          seats: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cells?: NonNullable<Json>
          class_id: string
          cols?: number
          created_at?: string
          created_by?: string | null
          front_at_top?: boolean
          id?: string
          name?: string
          rows?: number
          rules?: NonNullable<Json>
          seats?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          cells?: NonNullable<Json>
          class_id?: string
          cols?: number
          created_at?: string
          created_by?: string | null
          front_at_top?: boolean
          id?: string
          name?: string
          rows?: number
          rules?: NonNullable<Json>
          seats?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "seating_plans_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      student_code_assignments: {
        Row: {
          code_id: string
          created_at: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          code_id: string
          created_at?: string
          student_id: string
        }
        Update: {
          code_id?: string
          created_at?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_code_assignments_code_id_fkey"
            columns: ["code_id"]
            isOneToOne: false
            referencedRelation: "student_codes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_code_assignments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_codes: {
        Row: {
          code: string
          created_at: string
          id: string
          label: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          label: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          label?: string
        }
        Relationships: []
      }
      students: {
        Row: {
          admission_num: string | null
          created_at: string
          dob: string | null
          first_name: string
          gender: string | null
          house: string | null
          id: string
          last_name: string
          media_consent: boolean
          medical_notes: string | null
          parent_contact: string | null
          parent_user_id: string | null
          photo_url: string | null
          roll_group: string | null
          user_id: string | null
          year_group: string | null
        }
        ComputedFields: never
        Insert: {
          admission_num?: string | null
          created_at?: string
          dob?: string | null
          first_name: string
          gender?: string | null
          house?: string | null
          id?: string
          last_name: string
          media_consent?: boolean
          medical_notes?: string | null
          parent_contact?: string | null
          parent_user_id?: string | null
          photo_url?: string | null
          roll_group?: string | null
          user_id?: string | null
          year_group?: string | null
        }
        Update: {
          admission_num?: string | null
          created_at?: string
          dob?: string | null
          first_name?: string
          gender?: string | null
          house?: string | null
          id?: string
          last_name?: string
          media_consent?: boolean
          medical_notes?: string | null
          parent_contact?: string | null
          parent_user_id?: string | null
          photo_url?: string | null
          roll_group?: string | null
          user_id?: string | null
          year_group?: string | null
        }
        Relationships: []
      }
      timetable_slots: {
        Row: {
          class_id: string
          day_of_week: number
          id: string
          period_num: number
          room: string | null
          week_type: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          day_of_week: number
          id?: string
          period_num: number
          room?: string | null
          week_type?: string
        }
        Update: {
          class_id?: string
          day_of_week?: number
          id?: string
          period_num?: number
          room?: string | null
          week_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "timetable_slots_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_view_student: { Args: { _student_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      my_student_class_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      next_school_day: { Args: { _d: string }; Returns: string }
    }
    Enums: {
      app_role: "admin" | "teacher" | "student" | "parent"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "teacher", "student", "parent"],
    },
  },
} as const
