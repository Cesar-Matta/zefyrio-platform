// Shared TypeScript types for Zefyrio Superadmin platform.

export type PlanId = 'free' | 'trial' | 'pro_monthly' | 'pro_yearly' | 'vip' | 'enterprise';
export type PaymentStatus = 'paid' | 'pending' | 'failed' | 'refunded';
export type PaymentProvider = 'manual' | 'nequi' | 'pse' | 'transfer' | 'stripe' | 'mercadopago' | 'apple' | 'google';
export type TicketCategory = 'support' | 'access' | 'billing' | 'feature' | 'enterprise';
export type TicketPriority = 'normal' | 'high' | 'urgent';
export type TicketStatus = 'new' | 'in_progress' | 'resolved' | 'closed';
export type AnnouncementTone = 'info' | 'success' | 'warning';
export type ActivityEventType = 'page_enter' | 'login' | 'logout' | 'feature' | 'click' | 'action';

export interface AdminActivityItem {
  id: number;
  createdAt: string;
  userId: string | null;
  userEmail: string | null;
  eventType: ActivityEventType;
  action: string;
  route: string;
  ip: string | null;
  country: string | null;
  city: string | null;
  device: 'mobile' | 'desktop';
  userAgent: string | null;
}

export interface AdminUserFlightItem {
  id: string;
  startedAt: string;
  durationSeconds: number;
  status: string | null;
  droneLabel: string | null;
  placeName: string | null;
  latitude: number | null;
  longitude: number | null;
  notes: string | null;
}

export interface AdminUserDroneItem {
  id: string;
  nickname: string | null;
  manufacturer: string | null;
  model: string;
  serialNumber: string | null;
  registration: string | null;
  registrationExpires: string | null;
  retired: boolean;
}

export interface AdminUserDocumentItem {
  id: string;
  kind: string;
  title: string | null;
  authority: string | null;
  category: string | null;
  number: string | null;
  issuedOn: string | null;
  expiresOn: string | null;
  filePaths: string[];
  notes: string | null;
}

export interface AdminUserSpotItem {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
}

export const PLAN_LABELS: Record<PlanId, string> = {
  free: 'Gratis',
  trial: 'Trial Pro',
  pro_monthly: 'Pro Mensual',
  pro_yearly: 'Pro Anual',
  vip: 'Cortesía VIP',
  enterprise: 'Empresa',
};

export const PAYMENT_PROVIDER_LABELS: Record<PaymentProvider, string> = {
  manual: 'Manual',
  nequi: 'Nequi',
  pse: 'PSE',
  transfer: 'Transferencia',
  stripe: 'Stripe',
  mercadopago: 'MercadoPago',
  apple: 'App Store',
  google: 'Google Play',
};

export const TICKET_CATEGORY_LABELS: Record<TicketCategory, string> = {
  support: 'Soporte técnico',
  access: 'Problema de acceso',
  billing: 'Pagos / Plan Pro',
  feature: 'Sugerencia',
  enterprise: 'Empresa / Flota',
};

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  new: 'Nuevo',
  in_progress: 'En proceso',
  resolved: 'Resuelto',
  closed: 'Cerrado',
};

export interface AdminUserSummary {
  id: string;
  email: string;
  createdAt: string;
  lastSignInAt: string | null;
  lastSeenAt: string | null;
  totalVisits: number;
  emailConfirmed: boolean;
  banned: boolean;
  bannedUntil: string | null;
  provider: string;
  fullName: string | null;
  city: string | null;
  country: string | null;
  hasProfile: boolean;
  flightsCount: number;
  dronesCount: number;
  plan: PlanId;
  planExpiresAt: string | null;
  tags: string[];
  supportNote: string | null;
  organizationName: string | null;
}

export interface AdminUserDetail extends AdminUserSummary {
  phone: string | null;
  docType: string | null;
  docNumber: string | null;
  operatorName: string | null;
  operatorNumber: string | null;
  priorHours: number;
  batteriesCount: number;
  spotsCount: number;
  hasPush: boolean;
  flights: AdminUserFlightItem[];
  drones: AdminUserDroneItem[];
  documents: AdminUserDocumentItem[];
  spots: AdminUserSpotItem[];
  recentActivity: AdminActivityItem[];
  payments: AdminPaymentItem[];
  tickets: AdminTicketItem[];
  auditLogs: AdminAuditEntry[];
}

export interface AdminAuditEntry {
  id: string;
  adminEmail: string;
  action: string;
  targetUserId: string | null;
  targetEmail: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface AdminDailyPoint {
  day: string; // YYYY-MM-DD
  signups: number;
  uniqueVisitors: number;
  totalVisits: number;
  demoVisits: number;
}

export const FEATURE_LABELS: Record<string, string> = {
  tab_inicio: 'Pantalla Inicio (Portada)',
  tab_vuelo: 'Pestaña Vuelo (HUD)',
  tab_clima: 'Pestaña Clima',
  tab_mapa: 'Pestaña Mapa Aeronáutico',
  tab_bitacora: 'Pestaña Bitácora',
  tab_windy: 'Modo Viento (Windy)',
  tool_profile: 'Mi Perfil y Documentos',
  tool_drones: 'Mis Drones',
  tool_batteries: 'Baterías y Mantenimiento',
  tool_spots: 'Mis Spots Favoritos',
  tool_passport: 'Pasaporte de Piloto',
  tool_carnet: 'Carnet de Inspección',
  tool_courses: 'Cursos y Hoja de Vida (CV)',
  tool_quotes: 'Cotizador de Misiones',
  tool_settings: 'Configuración y Límites',
  tool_support: 'Contacto y Soporte',
  action_new_flight: 'Registrar Nuevo Vuelo',
  action_mission_pdf: 'Reporte de Misión PDF',
  action_location_search: 'Buscador de Lugares',
  onboarding_completed: 'Perfil Completado (Bienvenida)',
};

export interface AdminFeatureUsage {
  feature: string;
  label: string;
  count: number;
  uniqueUsers: number;
}

export interface AdminOverviewData {
  ready: boolean;
  missingEnv?: string;
  migration0009Ready: boolean;
  rangeDays: number;
  registrations: {
    totalUsers: number;
    confirmedUsers: number;
    newToday: number;
    new7d: number;
    new30d: number;
    withProfile: number;
    incompleteProfiles: number;
    withFlights: number;
    suspendedUsers: number;
    demoAccounts: number;
    paidOrVipUsers: number;
    expiringSoon7d: number;
  };
  traffic: {
    visitsTableReady: boolean;
    uniqueToday: number;
    unique7d: number;
    unique30d: number;
    totalVisits30d: number;
    demoVisits30d: number;
    activeUsersToday: number; // DAU
    activeUsers7d: number;    // WAU
    activeUsers30d: number;   // MAU
    mobileSharePct: number;
  };
  platform: {
    totalFlights: number;
    totalDrones: number;
    openTickets: number;
    newTickets: number;
    revenueMonthUsdCents: number;
    revenueTotalUsdCents: number;
    mrrUsdCents: number;
    organizationsCount: number;
  };
  funnel: {
    visitors30d: number;
    demoUsers30d: number;
    registered: number;
    confirmed: number;
    withProfile: number;
    withFlight: number;
    proOrVip: number;
  };
  providers: Array<{ name: string; count: number }>;
  topCountries: Array<{ country: string; count: number }>;
  topFeatures: AdminFeatureUsage[];
  featuresTableReady: boolean;
  series: AdminDailyPoint[];
}

export interface AdminPaymentItem {
  id: string;
  userId: string | null;
  userEmail: string | null;
  organizationId: string | null;
  amountCents: number;
  currency: string;
  amountUsdCents: number;
  planGranted: PlanId | null;
  periodDays: number | null;
  status: PaymentStatus;
  provider: PaymentProvider;
  providerTxId: string | null;
  reference: string | null;
  notes: string;
  createdBy: string | null;
  paidAt: string;
  createdAt: string;
}

export interface AdminTicketItem {
  id: number;
  userId: string | null;
  email: string;
  name: string | null;
  phone: string | null;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  subject: string;
  message: string;
  meta: Record<string, unknown>;
  adminNotes: string;
  assignedTo: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAnnouncementItem {
  id: string;
  title: string;
  body: string;
  tone: AnnouncementTone;
  active: boolean;
  startsAt: string | null;
  endsAt: string | null;
  createdBy: string | null;
  createdAt: string;
}
