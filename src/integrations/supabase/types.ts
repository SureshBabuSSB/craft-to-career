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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      balance_reminders: {
        Row: {
          created_at: string
          due_at: string
          enrollment_id: string
          id: string
          kind: string
          last_error: string | null
          message_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          due_at: string
          enrollment_id: string
          id?: string
          kind: string
          last_error?: string | null
          message_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          due_at?: string
          enrollment_id?: string
          id?: string
          kind?: string
          last_error?: string | null
          message_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "balance_reminders_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
        ]
      }
      call_requests: {
        Row: {
          background: string
          created_at: string
          email: string | null
          id: string
          name: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          background: string
          created_at?: string
          email?: string | null
          id?: string
          name: string
          phone: string
        }
        Update: {
          background?: string
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          phone?: string
        }
        Relationships: []
      }
      coupon_redemptions: {
        Row: {
          coupon_id: string
          created_at: string
          email: string
          enrollment_id: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          coupon_id: string
          created_at?: string
          email: string
          enrollment_id?: string | null
          id?: string
        }
        Update: {
          coupon_id?: string
          created_at?: string
          email?: string
          enrollment_id?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coupon_redemptions_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_redemptions_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: true
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
        ]
      }
      coupons: {
        Row: {
          active: boolean
          code: string
          course: string
          created_at: string
          discount: number
          expires_at: string | null
          id: string
          max_uses: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          course?: string
          created_at?: string
          discount: number
          expires_at?: string | null
          id?: string
          max_uses?: number | null
        }
        Update: {
          active?: boolean
          code?: string
          course?: string
          created_at?: string
          discount?: number
          expires_at?: string | null
          id?: string
          max_uses?: number | null
        }
        Relationships: []
      }
      course_pricing: {
        Row: {
          accepts_coupons: boolean
          balance_due_days: number
          course: string
          fee: number
          reservation: number
          updated_at: string
          value: number
        }
        ComputedFields: never
        Insert: {
          accepts_coupons?: boolean
          balance_due_days?: number
          course: string
          fee: number
          reservation: number
          updated_at?: string
          value: number
        }
        Update: {
          accepts_coupons?: boolean
          balance_due_days?: number
          course?: string
          fee?: number
          reservation?: number
          updated_at?: string
          value?: number
        }
        Relationships: []
      }
      enrollment_payments: {
        Row: {
          amount: number
          created_at: string
          enrollment_id: string
          id: string
          kind: string
          paid_at: string
          payment_link_id: string
          razorpay_payment_id: string
          receipt_seq: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          enrollment_id: string
          id?: string
          kind: string
          paid_at?: string
          payment_link_id: string
          razorpay_payment_id: string
          receipt_seq?: never
        }
        Update: {
          amount?: number
          created_at?: string
          enrollment_id?: string
          id?: string
          kind?: string
          paid_at?: string
          payment_link_id?: string
          razorpay_payment_id?: string
          receipt_seq?: never
        }
        Relationships: [
          {
            foreignKeyName: "enrollment_payments_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollment_welcome_emails: {
        Row: {
          enrollment_id: string
          last_error: string | null
          message_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enrollment_id: string
          last_error?: string | null
          message_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          enrollment_id?: string
          last_error?: string | null
          message_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollment_welcome_emails_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: true
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollments: {
        Row: {
          amount_paid: number
          balance_due_at: string | null
          balance_link_id: string | null
          balance_link_url: string | null
          coupon_id: string | null
          course: string
          created_at: string
          discount: number
          email: string
          id: string
          name: string
          payment_link_id: string | null
          payment_link_url: string | null
          phone: string
          receipt_fy: string | null
          receipt_no: number | null
          reservation: number
          status: string
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number
          balance_due_at?: string | null
          balance_link_id?: string | null
          balance_link_url?: string | null
          coupon_id?: string | null
          course: string
          created_at?: string
          discount?: number
          email: string
          id?: string
          name: string
          payment_link_id?: string | null
          payment_link_url?: string | null
          phone: string
          receipt_fy?: string | null
          receipt_no?: number | null
          reservation: number
          status?: string
          total: number
          updated_at?: string
        }
        Update: {
          amount_paid?: number
          balance_due_at?: string | null
          balance_link_id?: string | null
          balance_link_url?: string | null
          coupon_id?: string | null
          course?: string
          created_at?: string
          discount?: number
          email?: string
          id?: string
          name?: string
          payment_link_id?: string | null
          payment_link_url?: string | null
          phone?: string
          receipt_fy?: string | null
          receipt_no?: number | null
          reservation?: number
          status?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
        ]
      }
      paid_webinar_meet_deliveries: {
        Row: {
          attempt: number
          created_at: string
          error: string | null
          id: string
          meet_link: string
          note: string
          registration_id: string
          resend: boolean
          run_id: string | null
          send_at: string
          sent_at: string | null
          session_start: string
          status: string
          track: string
        }
        ComputedFields: never
        Insert: {
          attempt?: number
          created_at?: string
          error?: string | null
          id?: string
          meet_link: string
          note?: string
          registration_id: string
          resend?: boolean
          run_id?: string | null
          send_at: string
          sent_at?: string | null
          session_start: string
          status?: string
          track: string
        }
        Update: {
          attempt?: number
          created_at?: string
          error?: string | null
          id?: string
          meet_link?: string
          note?: string
          registration_id?: string
          resend?: boolean
          run_id?: string | null
          send_at?: string
          sent_at?: string | null
          session_start?: string
          status?: string
          track?: string
        }
        Relationships: [
          {
            foreignKeyName: "paid_webinar_meet_deliveries_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: true
            referencedRelation: "paid_webinar_registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      paid_webinar_registrations: {
        Row: {
          abandoned_email_sent_at: string | null
          amount_paise: number
          background: string
          confirmation_email_sent_at: string | null
          created_at: string
          email: string
          email_error: string | null
          id: string
          name: string
          paid_at: string | null
          payment_status: string
          razorpay_payment_id: string | null
          razorpay_payment_link_id: string | null
          razorpay_payment_url: string | null
          receipt_fy: string | null
          receipt_no: number | null
          request_id: string
          sheet_synced: boolean
          track: string
          whatsapp_e164: string
        }
        ComputedFields: never
        Insert: {
          abandoned_email_sent_at?: string | null
          amount_paise?: number
          background: string
          confirmation_email_sent_at?: string | null
          created_at?: string
          email: string
          email_error?: string | null
          id?: string
          name: string
          paid_at?: string | null
          payment_status?: string
          razorpay_payment_id?: string | null
          razorpay_payment_link_id?: string | null
          razorpay_payment_url?: string | null
          receipt_fy?: string | null
          receipt_no?: number | null
          request_id: string
          sheet_synced?: boolean
          track: string
          whatsapp_e164: string
        }
        Update: {
          abandoned_email_sent_at?: string | null
          amount_paise?: number
          background?: string
          confirmation_email_sent_at?: string | null
          created_at?: string
          email?: string
          email_error?: string | null
          id?: string
          name?: string
          paid_at?: string | null
          payment_status?: string
          razorpay_payment_id?: string | null
          razorpay_payment_link_id?: string | null
          razorpay_payment_url?: string | null
          receipt_fy?: string | null
          receipt_no?: number | null
          request_id?: string
          sheet_synced?: boolean
          track?: string
          whatsapp_e164?: string
        }
        Relationships: [
          {
            foreignKeyName: "paid_webinar_registrations_track_fkey"
            columns: ["track"]
            isOneToOne: false
            referencedRelation: "paid_webinar_settings"
            referencedColumns: ["track"]
          },
        ]
      }
      paid_webinar_settings: {
        Row: {
          core_duration_label: string
          language_badge_label: string
          offline_registered: number
          online_adjustment: number
          paid_whatsapp_group_url: string
          qa_label: string
          seat_capacity: number
          session_start: string | null
          status: string
          sunday_followup_label: string
          ticket_price_paise: number
          track: string
          updated_at: string
          webinar_date_label: string
        }
        ComputedFields: never
        Insert: {
          core_duration_label?: string
          language_badge_label?: string
          offline_registered?: number
          online_adjustment?: number
          paid_whatsapp_group_url?: string
          qa_label?: string
          seat_capacity?: number
          session_start?: string | null
          status?: string
          sunday_followup_label?: string
          ticket_price_paise?: number
          track: string
          updated_at?: string
          webinar_date_label?: string
        }
        Update: {
          core_duration_label?: string
          language_badge_label?: string
          offline_registered?: number
          online_adjustment?: number
          paid_whatsapp_group_url?: string
          qa_label?: string
          seat_capacity?: number
          session_start?: string | null
          status?: string
          sunday_followup_label?: string
          ticket_price_paise?: number
          track?: string
          updated_at?: string
          webinar_date_label?: string
        }
        Relationships: []
      }
      resume_reviewers: {
        Row: {
          user_id: string
        }
        ComputedFields: never
        Insert: {
          user_id: string
        }
        Update: {
          user_id?: string
        }
        Relationships: []
      }
      resume_submissions: {
        Row: {
          consent_at: string
          created_at: string
          file_name: string
          file_path: string
          file_size: number
          id: string
          name: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          consent_at?: string
          created_at?: string
          file_name: string
          file_path: string
          file_size: number
          id?: string
          name: string
          phone: string
        }
        Update: {
          consent_at?: string
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number
          id?: string
          name?: string
          phone?: string
        }
        Relationships: []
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
      webinar_meet_deliveries: {
        Row: {
          attempt: number
          created_at: string
          error: string | null
          id: string
          language: string
          meet_link: string
          note: string
          registration_id: string
          resend: boolean
          run_id: string | null
          send_at: string
          sent_at: string | null
          session_start: string
          status: string
          webinar_date: string
        }
        ComputedFields: never
        Insert: {
          attempt?: number
          created_at?: string
          error?: string | null
          id?: string
          language: string
          meet_link: string
          note?: string
          registration_id: string
          resend?: boolean
          run_id?: string | null
          send_at: string
          sent_at?: string | null
          session_start: string
          status?: string
          webinar_date: string
        }
        Update: {
          attempt?: number
          created_at?: string
          error?: string | null
          id?: string
          language?: string
          meet_link?: string
          note?: string
          registration_id?: string
          resend?: boolean
          run_id?: string | null
          send_at?: string
          sent_at?: string | null
          session_start?: string
          status?: string
          webinar_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "webinar_meet_deliveries_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "webinar_registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      webinar_registrations: {
        Row: {
          ad_language: string | null
          created_at: string
          email: string | null
          email_error: string | null
          greeting_sent_at: string | null
          id: string
          meet_sent_at: string | null
          name: string
          phone: string
          profile: string | null
          sheet_synced_at: string | null
          source: string | null
          status: string
          sync_token: string | null
          webinar_date: string
        }
        ComputedFields: never
        Insert: {
          ad_language?: string | null
          created_at?: string
          email?: string | null
          email_error?: string | null
          greeting_sent_at?: string | null
          id?: string
          meet_sent_at?: string | null
          name: string
          phone: string
          profile?: string | null
          sheet_synced_at?: string | null
          source?: string | null
          status?: string
          sync_token?: string | null
          webinar_date: string
        }
        Update: {
          ad_language?: string | null
          created_at?: string
          email?: string | null
          email_error?: string | null
          greeting_sent_at?: string | null
          id?: string
          meet_sent_at?: string | null
          name?: string
          phone?: string
          profile?: string | null
          sheet_synced_at?: string | null
          source?: string | null
          status?: string
          sync_token?: string | null
          webinar_date?: string
        }
        Relationships: []
      }
      webinar_settings: {
        Row: {
          banner_cta_label: string
          banner_cta_url: string
          banner_enabled: boolean
          banner_headline: string
          banner_text: string
          banner_webinar_language: string | null
          comm_cohort_month: string
          comm_cohort_start_date: string | null
          core_duration: string
          details: string
          id: number
          offline_registered: number
          online_adjustment: number
          published: boolean
          qa_duration: string
          registration_open: boolean
          seat_cap: number
          start_time: string | null
          title: string
          updated_at: string
          webinar_date: string
          whatsapp_url: string
        }
        ComputedFields: never
        Insert: {
          banner_cta_label?: string
          banner_cta_url?: string
          banner_enabled?: boolean
          banner_headline?: string
          banner_text?: string
          banner_webinar_language?: string | null
          comm_cohort_month?: string
          comm_cohort_start_date?: string | null
          core_duration?: string
          details?: string
          id?: number
          offline_registered?: number
          online_adjustment?: number
          published?: boolean
          qa_duration?: string
          registration_open?: boolean
          seat_cap?: number
          start_time?: string | null
          title?: string
          updated_at?: string
          webinar_date: string
          whatsapp_url?: string
        }
        Update: {
          banner_cta_label?: string
          banner_cta_url?: string
          banner_enabled?: boolean
          banner_headline?: string
          banner_text?: string
          banner_webinar_language?: string | null
          comm_cohort_month?: string
          comm_cohort_start_date?: string | null
          core_duration?: string
          details?: string
          id?: number
          offline_registered?: number
          online_adjustment?: number
          published?: boolean
          qa_duration?: string
          registration_open?: boolean
          seat_cap?: number
          start_time?: string | null
          title?: string
          updated_at?: string
          webinar_date?: string
          whatsapp_url?: string
        }
        Relationships: []
      }
      webinar_update_emails: {
        Row: {
          created_at: string
          created_by: string
          id: string
          message: string
          registration_id: string
          request_id: string
          sent_at: string | null
          status: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          message: string
          registration_id: string
          request_id: string
          sent_at?: string | null
          status?: string
          subject: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          message?: string
          registration_id?: string
          request_id?: string
          sent_at?: string | null
          status?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "webinar_update_emails_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "webinar_registrations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_review_resumes: { Args: Record<PropertyKey, never>; Returns: boolean }
      check_coupon: {
        Args: { _code: string; _course: string }
        Returns: {
          discount: number
          reason: string
        }[]
      }
      claim_enrollment_welcome: {
        Args: { _enrollment_id: string }
        Returns: boolean
      }
      course_price: {
        Args: { _course: string }
        Returns: {
          accepts_coupons: boolean
          balance_due_days: number
          fee: number
          reservation: number
          value: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      public_site_settings: { Args: Record<PropertyKey, never>; Returns: Json }
      public_site_settings_base: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      register_webinar: {
        Args: {
          _date: string
          _email?: string
          _language: string
          _name: string
          _phone: string
          _profile: string
          _source: string
          _sync_token: string
        }
        Returns: string
      }
      register_webinar_interest: {
        Args: {
          _date: string
          _email?: string
          _language: string
          _name: string
          _phone: string
          _profile: string
          _source: string
          _sync_token: string
        }
        Returns: string
      }
      reserve_resume_submission: {
        Args: {
          _file_name: string
          _file_size: number
          _id: string
          _name: string
          _phone: string
        }
        Returns: boolean
      }
      webinar_seats_left: { Args: { _language?: string }; Returns: number }
      webinar_seats_taken: { Args: { _date: string }; Returns: number }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
