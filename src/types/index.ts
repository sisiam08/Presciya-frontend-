

export enum SystemRole {
  USER = "USER",
  SUPER_ADMIN = "SUPER_ADMIN",
}

export enum WorkspaceRole {
  OWNER = "OWNER",
  ADMIN = "ADMIN",
  DOCTOR = "DOCTOR",
  MANAGER = "MANAGER",
  ASSISTANT = "ASSISTANT",
}

export enum WorkspaceType {
  PERSONAL = "PERSONAL",
  CHAMBER = "CHAMBER",
  INSTITUTION = "INSTITUTION",
}

export enum MembershipStatus {
  PENDING = "PENDING",
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
  SUSPENDED = "SUSPENDED",
}

export enum VerificationStatus {
  PENDING = "PENDING",
  UNDER_REVIEW = "UNDER_REVIEW",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
}



export interface User {
  id: string;
  email: string;
  name: string;
  systemRole: SystemRole;
  isActive: boolean;
  isVerified: boolean;
  image?: string;
  createdAt: string;
  updatedAt: string;
}



export interface DoctorProfile {
  id: string;
  userId: string;
  name?: string;
  bmdcNumber?: string;
  qualifications?: string;
  specialization?: string;
  designation?: string;
  yearsOfExperience?: number;
  signatureUrl?: string;
  verificationStatus: VerificationStatus;
  bio?: string;
  
  prescriptionLanguage?: PrescriptionLanguage;
  prescriptionTemplate?: PrescriptionDesignTemplate;
  user?: User;
  createdAt: string;
  updatedAt: string;
}



export interface Workspace {
  id: string;
  name: string;
  slug: string;
  type: WorkspaceType;
  ownerId: string;
  isActive: boolean;
  slogan?: string;
  logo?: string;
  templateConfig?: Record<string, unknown> | null;
  
  role?: WorkspaceRole;
  createdAt: string;
  updatedAt: string;
}

export interface Membership {
  id: string;
  userId: string;
  workspaceId: string;
  role: WorkspaceRole;
  status: MembershipStatus;
  workspace?: Workspace;
  user?: User;
  createdAt: string;
}

export interface Invitation {
  id: string;
  email: string;
  workspaceId: string;
  role: WorkspaceRole;
  status: string;
  token?: string;
  workspace?: Workspace;
  createdAt: string;
  expiresAt?: string;
}



export interface Patient {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  gender: "MALE" | "FEMALE";
  dateOfBirth?: string;
  age?: number;
  bloodGroup?: string;
  weight?: number;
  height?: number;
  address?: string;
  allergies?: string;
  
  chronicDiseases?: string;
  
  chronicConditions?: string;
  emergencyContact?: string;
  
  patientNotes?: string;
  
  medicalNotes?: string;
  patientId?: string;
  workspaceId?: string;
  lastVisit?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PatientTimeline {
  id: string;
  patientId: string;
  eventType: string;
  description?: string;
  entityId?: string;
  createdAt: string;
}



export interface Chamber {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  visitingHours?: string;
  logo?: string;
  footerText?: string;
  templateConfig?: Record<string, unknown> | null;
  contactNumbers?: Array<{ id?: string; phone: string; label?: string }>;
  workspaceId?: string;
  isActive: boolean;
  schedules?: ChamberSchedule[];
  createdAt: string;
  updatedAt: string;
}

export interface ChamberSchedule {
  id: string;
  chamberId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotDuration?: number;
  maxPatients?: number;
}



export enum PrescriptionStatus {
  DRAFT = "DRAFT",
  FINALIZED = "FINALIZED",
  CANCELLED = "CANCELLED",
}



export enum PrescriptionLanguage {
  ENGLISH = "ENGLISH",
  BANGLA = "BANGLA",
}


export enum PrescriptionDesignTemplate {
  DEFAULT = "DEFAULT",
  MODERN_CLINICAL = "MODERN_CLINICAL",
  MINIMAL_PROFESSIONAL = "MINIMAL_PROFESSIONAL",
  MODERN_MEDICAL = "MODERN_MEDICAL",
  ELEGANT_COMPACT = "ELEGANT_COMPACT",
}

export interface PrescriptionMedicine {
  id?: string;
  medicineId?: string;
  brandName: string;
  generic?: string;
  strength?: string;
  type?: string;
  dosagePattern?: string;
  frequency?: string;
  duration?: string;
  mealTiming?: string;
  instruction?: string;
  usageType?: string;
  morning?: number;
  noon?: number;
  night?: number;
  intervalDays?: number;
  specificDays?: string[] | string;
  applicationArea?: string;
  applicationAmount?: string;
  applicationFrequency?: string;
  dose?: string;
  frequencyMorning?: number;
  frequencyNoon?: number;
  frequencyNight?: number;
  frequencyEvening?: number;
  frequencyMidnight?: number;
  scheduleVersion?: number;
  durationValue?: number;
  durationUnit?: string;
  customScheduleJson?: Record<string, unknown>;
  notes?: string;
  quantity?: number;
}

export interface PrescriptionInvestigation {
  id?: string;
  testName: string;
  note?: string;
  order?: number;
}

export interface Prescription {
  id: string;
  patientId: string;
  doctorId?: string;
  chamberId?: string;
  workspaceId?: string;
  serialNumber?: string;
  complaints?: string;
  diagnosis?: string;
  clinicalNotes?: string;
  advises?: string;
  nextVisitDate?: string;
  
  history?: string;
  
  examRespiratoryRate?: string;
  examLungs?: string;
  examHeart?: string;
  examAnaemia?: string;
  examCyanosis?: string;
  examOedema?: string;
  examDehydration?: string;
  examBowel?: string;
  examBladder?: string;
  examSpo2?: string;
  examSystemic?: string;
  examOthers?: string;
  investigations?: PrescriptionInvestigation[];
  clinicalObservations?: Array<{
    id?: string;
    observedAt?: string;
    bloodPressure?: string | null;
    pulse?: number | null;
    temperature?: number | null;
    weight?: number | null;
    height?: string | null;
    respiratoryRate?: number | null;
    notes?: string | null;
  }>;
  appointmentId?: string | null;
  medicines: PrescriptionMedicine[];
  status: PrescriptionStatus;
  language?: PrescriptionLanguage;
  template?: PrescriptionDesignTemplate;
  pdfUrl?: string;
  verificationCode?: string;
  patient?: Patient;
  chamber?: Chamber;
  createdAt: string;
  updatedAt: string;
}



export enum FinancialTransactionType {
  INCOME = "INCOME",
  EXPENSE = "EXPENSE",
}

export type PaymentMethod =
  | "CASH"
  | "CARD"
  | "BANK_TRANSFER"
  | "MOBILE_BANKING"
  | "CHEQUE"
  | "ONLINE_GATEWAY";

export interface FinancialCategory {
  id: string;
  workspaceId: string | null;
  name: string;
  type: FinancialTransactionType;
  description?: string | null;
  isSystem: boolean;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface FinancialTransaction {
  id: string;
  workspaceId: string;
  workspace?: { id: string; name: string };
  createdById: string;
  createdBy?: { id: string; name: string };
  type: FinancialTransactionType;
  amount: number;
  categoryId: string;
  category?: { id: string; name: string; type: FinancialTransactionType };
  paymentMethod: PaymentMethod;
  description?: string | null;
  notes?: string | null;
  transactionDate: string;
  patientId?: string | null;
  patient?: { id: string; name: string } | null;
  appointmentId?: string | null;
  prescriptionId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FinanceSummary {
  totalIncome: number;
  totalExpense: number;
  netResult: number;
  incomeCount: number;
  expenseCount: number;
  transactionCount: number;
  currency: string;
  workspaceCount: number;
  period: { period: string; start: string | null; end: string | null };
}

export interface FinanceCategoryTotal {
  categoryId: string;
  name: string;
  total: number;
  count: number;
}

export interface FinanceWorkspaceTotal {
  workspaceId: string;
  workspaceName: string;
  income: number;
  expense: number;
  net: number;
}

export interface FinanceReport {
  summary: {
    totalIncome: number;
    totalExpense: number;
    netResult: number;
    incomeCount: number;
    expenseCount: number;
    transactionCount: number;
  };
  incomeByCategory: FinanceCategoryTotal[];
  expenseByCategory: FinanceCategoryTotal[];
  timeSeries: { bucket: string; income: number; expense: number; net: number }[];
  workspaceSummary: FinanceWorkspaceTotal[];
  currency: string;
  period: {
    period: string;
    start: string | null;
    end: string | null;
    groupBy: string;
  };
}



export interface Medicine {
  id: string;
  brandName: string;
  genericName?: string;
  strength?: string;
  form?: string;
  manufacturer?: string;
  isFavorite?: boolean;
}




export enum AppointmentStatus {
  PENDING = "PENDING",
  CONFIRMED = "CONFIRMED",
  RUNNING = "RUNNING",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
  NO_SHOW = "NO_SHOW",
}

export enum AppointmentType {
  NORMAL = "NORMAL",
  FOLLOW_UP = "FOLLOW_UP",
}

export enum AppointmentPaymentStatus {
  PENDING = "PENDING",
  PAID = "PAID",
  FREE = "FREE",
  CANCELLED = "CANCELLED",
  REFUNDED = "REFUNDED",
}

export interface Appointment {
  id: string;
  patientId: string;
  chamberId?: string | null;
  workspaceId: string;
  serialNumber?: number;
  serialNo?: number;
  scheduledDate?: string;
  appointmentDate?: string;
  status: AppointmentStatus;
  appointmentType?: AppointmentType;
  visitingFee?: number | null;
  discount?: number;
  payableAmount?: number | null;
  paidAmount?: number;
  paymentStatus?: AppointmentPaymentStatus;
  paymentMethod?: string | null;
  paidAt?: string | null;
  revenueSharePercent?: number | null;
  hospitalShareAmount?: number | null;
  doctorShareAmount?: number | null;
  followUpOfId?: string | null;
  notes?: string;
  patient?: Patient;
  chamber?: Chamber;
  doctor?: { id: string; name: string };
  createdAt: string;
}

export interface VisitingFee {
  id: string;
  doctorId: string;
  workspaceId: string;
  visitingFee: number;
  followUpFee: number | null;
  isActive: boolean;
}

export interface RevenueShareOverride {
  doctorId: string;
  doctorName: string;
  percentage: number;
}

export interface RevenueShareConfig {
  defaultPercentage: number;
  overrides: RevenueShareOverride[];
}



export enum NotificationType {
  VERIFICATION = "VERIFICATION",
  INVITATION = "INVITATION",
  PRESCRIPTION = "PRESCRIPTION",
  APPOINTMENT = "APPOINTMENT",
  PAYMENT = "PAYMENT",
  SUBSCRIPTION = "SUBSCRIPTION",
  SYSTEM = "SYSTEM",
  USER_ACTION = "USER_ACTION",
}

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  entityId?: string;
  entityType?: string;
  createdAt: string;
}



export interface SubscriptionPlan {
  id: string;
  name: string;
  slug: string;
  price: number;
  currency: string;
  period: "MONTHLY" | "YEARLY";
  features: PlanFeature[];
}

export interface PlanFeature {
  id: string;
  featureKey: string;
  featureName: string;
  limitValue?: number;
}

export interface UserSubscription {
  id: string;
  userId: string;
  workspaceId?: string;
  planVariantId: string;
  status: string;
  startDate: string;
  endDate?: string;
  prescriptionsUsedToday: number;
  dailyLimit: number;
  planVariant?: SubscriptionPlan;
}

export interface Invoice {
  id: string;
  subscriptionId: string;
  amount: number;
  currency: string;
  status: string;
  paidAt?: string;
  createdAt: string;
}



export interface VerificationRequest {
  id: string;
  userId: string;
  type: "PERSONAL" | "INSTITUTION" | "DOCTOR";
  status: VerificationStatus;
  submittedData?: Record<string, unknown>;
  submittedAt: string;
  reviewerNotes?: string;
  reviewedAt?: string;
  user?: Pick<User, "id" | "name" | "email">;
  createdAt: string;
  updatedAt: string;
}



export interface InstitutionProfile {
  id: string;
  workspaceId: string;
  legalName: string;
  registrationNumber?: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  logoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  verificationStatus: VerificationStatus;
  createdAt: string;
}

export interface Department {
  id: string;
  workspaceId: string;
  name: string;
  description?: string;
  isActive: boolean;
  doctorCount?: number;
  createdAt: string;
}





export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  code?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}



export interface Toast {
  id: string;
  title?: string;
  description?: string;
  variant?: "default" | "success" | "destructive";
  duration?: number;
}

export interface FormFieldProps {
  label: string;
  placeholder?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
}
