import type {
  AbjadCalculationResult,
  AbjadVersion,
  AdminDashboardStats,
  AnalysisRecord,
  AppNotification,
  AppSettings,
  AuditLogEntry,
  CompatibilityRule,
  DashboardMetrics,
  DossierStatus,
  ElementCode,
  ElementCorrespondence,
  KnowledgeArticle,
  PrivacyRequest,
  PrivacyRequestType,
  PublicAppInfo,
  PublicDossier,
  QualityTestCase,
  RoleDefinition,
  SexOption,
  StoreSnapshot,
  SubscriptionType,
  UserRole,
} from '../../shared/types.ts';
import type { NormalizationOptions, TranscriptionProposal } from '../../shared/abjadEngine.ts';

export interface ActiveSession {
  userName: string;
  role: UserRole;
  adminToken?: string | null;
}

function makeHeaders(session: ActiveSession): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (session.adminToken) {
    headers.Authorization = `Bearer ${session.adminToken}`;
  }
  return headers;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  existingDossierId?: string;
  renewalInfo?: PublicAppInfo;
  constructor(
    message: string,
    status: number,
    extra?: { code?: string; existingDossierId?: string; renewalInfo?: PublicAppInfo }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = extra?.code;
    this.existingDossierId = extra?.existingDossierId;
    this.renewalInfo = extra?.renewalInfo;
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Erreur serveur (${res.status})`;
    let extra: { code?: string; existingDossierId?: string; renewalInfo?: PublicAppInfo } | undefined;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
      if (data?.code || data?.renewalInfo || data?.existingDossierId) {
        extra = {
          code: data.code,
          existingDossierId: data.existingDossierId,
          renewalInfo: data.renewalInfo,
        };
      }
    } catch {
      // keep default message
    }
    throw new ApiError(message, res.status, extra);
  }
  return res.json() as Promise<T>;
}

export interface SubscriptionPayloadPerson {
  lastName: string;
  firstName: string;
  sex: SexOption;
  whatsapp?: string;
  email?: string;
  country?: string;
  city?: string;
  pronunciationNote?: string;
  arabicText?: string;
}

export const api = {
  // --- Auth Status & Login (Seydina Fall) ---
  async getAdminAuthStatus(token?: string | null) {
    const res = await fetch('/api/v1/admin/auth/status', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return handleResponse<{
      configured: boolean;
      envManaged: boolean;
      envVarDetected?: boolean;
      hasLocalHash?: boolean;
      authenticated: boolean;
      adminName: string;
      adminEmail: string;
      whatsapp: string;
      address: string;
      sessionIdleMinutes: number;
    }>(res);
  },

  async claimAdminPassword(payload: {
    email: string;
    password: string;
    confirmPassword: string;
  }) {
    const res = await fetch('/api/v1/admin/auth/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return handleResponse<{
      token: string;
      admin: { name: string; email: string; whatsapp: string; address: string };
    }>(res);
  },

  async loginAdmin(payload: { email: string; password: string }) {
    const res = await fetch('/api/v1/admin/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return handleResponse<{
      token: string;
      admin: { name: string; email: string; whatsapp: string; address: string };
    }>(res);
  },

  async logoutAdmin(token: string) {
    const res = await fetch('/api/v1/admin/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    return handleResponse<{ ok: boolean }>(res);
  },

  async changeAdminPassword(
    token: string,
    payload: { currentPassword: string; newPassword: string }
  ) {
    const res = await fetch('/api/v1/admin/auth/change-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return handleResponse<{ updated: boolean }>(res);
  },

  // --- Public App Info (official Wave phone, address, service zones, 24h & fee) ---
  async getPublicInfo() {
    const res = await fetch('/api/v1/public/info');
    return handleResponse<PublicAppInfo>(res);
  },

  async previewTranscription(firstName: string, lastName: string) {
    const res = await fetch('/api/v1/public/preview-transcription', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName, lastName }),
    });
    return handleResponse<{
      proposedArabic: string;
      source: 'dictionnaire' | 'phonetique' | 'manuelle';
      passwordPreview: string;
    }>(res);
  },

  // --- Public Subscriptions & Confidential Lookup ---
  async submitSubscription(payload: {
    type: SubscriptionType;
    consentGiven: boolean;
    person1: SubscriptionPayloadPerson;
    person2?: SubscriptionPayloadPerson | null;
  }) {
    const res = await fetch('/api/v1/subscriptions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return handleResponse<{
      dossierId: string;
      accessCode: string;
      passwordSuffix: string | null;
      dossier: PublicDossier;
      accessActive: boolean;
      accessExpired: boolean;
      accessRemainingSeconds: number;
      renewalInfo: PublicAppInfo;
      notifications: AppNotification[];
      unreadCount: number;
      message: string;
    }>(res);
  },

  async lookupDossier(dossierId: string, accessCode: string) {
    const res = await fetch('/api/v1/subscriptions/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dossierId, accessCode }),
    });
    return handleResponse<{
      dossier: PublicDossier;
      accessActive: boolean;
      accessExpired: boolean;
      accessRemainingSeconds: number;
      renewalInfo: PublicAppInfo;
      notifications: AppNotification[];
      unreadCount: number;
    }>(res);
  },

  async getUserNotifications(dossierId: string, accessCode: string) {
    const res = await fetch('/api/v1/subscriptions/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dossierId, accessCode }),
    });
    return handleResponse<{ notifications: AppNotification[]; unreadCount: number }>(res);
  },

  async markUserNotificationsRead(dossierId: string, accessCode: string, id?: string) {
    const res = await fetch('/api/v1/subscriptions/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dossierId, accessCode, id }),
    });
    return handleResponse<{ notifications: AppNotification[]; unreadCount: number }>(res);
  },

  async notifyReportPrinted(dossierId: string, accessCode: string) {
    const res = await fetch('/api/v1/subscriptions/notify-print', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dossierId, accessCode }),
    });
    return handleResponse<{
      notified: boolean;
      notifications: AppNotification[];
      unreadCount: number;
    }>(res);
  },

  async requestRenewal(payload: {
    dossierId: string;
    accessCode: string;
    reference: string;
    senderPhone: string;
    oneClickReuse?: boolean;
  }) {
    const res = await fetch('/api/v1/subscriptions/request-renewal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return handleResponse<{
      dossier: PublicDossier;
      accessActive: boolean;
      accessExpired: boolean;
      accessRemainingSeconds: number;
      renewalInfo: PublicAppInfo;
      notifications: AppNotification[];
      unreadCount: number;
      waProofUrl: string;
      message: string;
    }>(res);
  },

  async submitPrivacyRequest(payload: {
    dossierId: string;
    accessCode: string;
    type: PrivacyRequestType;
    message: string;
  }) {
    const res = await fetch('/api/v1/subscriptions/privacy-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return handleResponse<{ request: PrivacyRequest }>(res);
  },

  // --- Compatibility Rules (Super Admin only) ---
  async getPublicCompatibilityRules(token?: string | null) {
    const res = await fetch('/api/v1/compatibility/rules', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return handleResponse<{ version: string; rules: CompatibilityRule[] }>(res);
  },

  // --- Admin Dossiers & Control Center ---
  async getAdminDashboard(token: string) {
    const res = await fetch('/api/v1/admin/dashboard', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return handleResponse<AdminDashboardStats>(res);
  },

  async getAdminDossiers(token: string) {
    const res = await fetch('/api/v1/admin/dossiers', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return handleResponse<{ dossiers: PublicDossier[] }>(res);
  },

  async exportDossiersCsv(token: string): Promise<Blob> {
    const res = await fetch('/api/v1/admin/dossiers/export-csv', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new Error(`Impossible d’exporter le CSV (${res.status}).`);
    }
    return res.blob();
  },

  async getAdminNotifications(token: string) {
    const res = await fetch('/api/v1/admin/notifications', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return handleResponse<{ notifications: AppNotification[]; unreadCount: number }>(res);
  },

  async markAdminNotificationsRead(token: string, id?: string) {
    const res = await fetch('/api/v1/admin/notifications/read', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ id }),
    });
    return handleResponse<{ notifications: AppNotification[]; unreadCount: number }>(res);
  },

  async updateDossierTranscription(
    token: string,
    id: string,
    payload: { person1Arabic?: string; person2Arabic?: string; validate: boolean }
  ) {
    const res = await fetch(`/api/v1/admin/dossiers/${encodeURIComponent(id)}/transcription`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return handleResponse<{ dossier: PublicDossier }>(res);
  },

  async calculateDossierPM(token: string, id: string) {
    const res = await fetch(`/api/v1/admin/dossiers/${encodeURIComponent(id)}/calculate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    return handleResponse<{ dossier: PublicDossier }>(res);
  },

  async updateDossierStatus(
    token: string,
    id: string,
    payload: {
      status?: DossierStatus;
      adminNotes?: string;
      suspended?: boolean;
      transmissionChannel?: 'WHATSAPP' | 'EMAIL' | 'ESPACE_PRIVE';
      reason?: string;
    }
  ) {
    const res = await fetch(`/api/v1/admin/dossiers/${encodeURIComponent(id)}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return handleResponse<{ dossier: PublicDossier }>(res);
  },

  async getWhatsAppDraft(token: string, id: string, target: 'person1' | 'person2' = 'person1') {
    const res = await fetch(`/api/v1/admin/dossiers/${encodeURIComponent(id)}/whatsapp-draft`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ target }),
    });
    return handleResponse<{
      message: string;
      phone: string;
      officialPhone?: string;
      waUrl: string;
      mailtoUrl: string;
      note: string;
    }>(res);
  },

  async approveDossierRenewal(
    token: string,
    id: string,
    payload: { hours?: number; note?: string; fromValidationTime?: boolean } = {}
  ) {
    const res = await fetch(`/api/v1/admin/dossiers/${encodeURIComponent(id)}/approve-renewal`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return handleResponse<{
      dossier: PublicDossier;
      extendedHours: number;
      validatedAt: string;
      accessExpiresAt: string;
    }>(res);
  },

  async getAdminSettings(token: string) {
    const res = await fetch('/api/v1/admin/settings', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return handleResponse<{
      admin: { name: string; email: string; whatsapp: string; address: string };
      settings: AppSettings;
    }>(res);
  },

  async updateAdminSettings(
    token: string,
    payload: Partial<AppSettings> & { name?: string; email?: string }
  ) {
    const res = await fetch('/api/v1/admin/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return handleResponse<{
      admin: { name: string; email: string; whatsapp: string; address: string };
      settings: AppSettings;
    }>(res);
  },

  async deleteDossier(token: string, id: string, reason: string) {
    const res = await fetch(`/api/v1/admin/dossiers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reason }),
    });
    return handleResponse<{ deleted: boolean; id: string }>(res);
  },

  async getAdminCompatibility(token: string) {
    const res = await fetch('/api/v1/admin/compatibility', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return handleResponse<{ version: string; rules: CompatibilityRule[] }>(res);
  },

  async updateCompatibilityRule(
    token: string,
    id: string,
    payload: { status: string; interpretation: string; genderNote?: string; reason: string }
  ) {
    const res = await fetch(`/api/v1/admin/compatibility/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return handleResponse<{
      version: string;
      rule: CompatibilityRule;
      rules: CompatibilityRule[];
    }>(res);
  },

  async getPrivacyRequests(token: string) {
    const res = await fetch('/api/v1/admin/privacy-requests', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return handleResponse<{ requests: PrivacyRequest[] }>(res);
  },

  async updatePrivacyRequest(
    token: string,
    id: string,
    payload: { status: 'EN_ATTENTE' | 'TRAITEE'; adminNote: string }
  ) {
    const res = await fetch(`/api/v1/admin/privacy-requests/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return handleResponse<{ request: PrivacyRequest }>(res);
  },

  // --- Existing Reference & Pedagogical API ---
  async getRoles(session: ActiveSession) {
    const res = await fetch('/api/v1/roles', { headers: makeHeaders(session) });
    return handleResponse<{ roles: RoleDefinition[] }>(res);
  },

  async getDashboard(session: ActiveSession) {
    const res = await fetch('/api/v1/dashboard', { headers: makeHeaders(session) });
    return handleResponse<DashboardMetrics>(res);
  },

  async getAbjad(session: ActiveSession) {
    const res = await fetch('/api/v1/abjad', { headers: makeHeaders(session) });
    return handleResponse<{ activeVersion: AbjadVersion; versions: AbjadVersion[] }>(res);
  },

  async updateAbjadLetter(
    session: ActiveSession,
    letter: string,
    payload: { value: number; reason: string; explanation?: string }
  ) {
    const res = await fetch(`/api/v1/abjad/letters/${encodeURIComponent(letter)}`, {
      method: 'PUT',
      headers: makeHeaders(session),
      body: JSON.stringify(payload),
    });
    return handleResponse<{ activeVersion: AbjadVersion; versions: AbjadVersion[] }>(res);
  },

  async restoreAbjadVersion(session: ActiveSession, version: string, reason: string) {
    const res = await fetch(`/api/v1/abjad/versions/${encodeURIComponent(version)}/restore`, {
      method: 'POST',
      headers: makeHeaders(session),
      body: JSON.stringify({ reason }),
    });
    return handleResponse<{ activeVersion: AbjadVersion; versions: AbjadVersion[] }>(res);
  },

  async proposeTranscription(session: ActiveSession, text: string) {
    const res = await fetch('/api/v1/transcriptions/propose', {
      method: 'POST',
      headers: makeHeaders(session),
      body: JSON.stringify({ text }),
    });
    return handleResponse<TranscriptionProposal>(res);
  },

  async calculate(
    session: ActiveSession,
    payload: {
      arabicText: string;
      abjadVersion?: string;
      systemMode?: 'maghrebi' | 'mashriqi';
      options?: NormalizationOptions;
    }
  ) {
    const res = await fetch('/api/v1/calculate', {
      method: 'POST',
      headers: makeHeaders(session),
      body: JSON.stringify({
        arabic_text: payload.arabicText,
        abjad_version: payload.abjadVersion,
        system_mode: payload.systemMode,
        options: payload.options,
      }),
    });
    return handleResponse<
      AbjadCalculationResult & { element: ElementCorrespondence; systemMode: 'maghrebi' | 'mashriqi' }
    >(res);
  },

  async getAnalyses(session: ActiveSession) {
    const res = await fetch('/api/v1/analyses', { headers: makeHeaders(session) });
    return handleResponse<{ analyses: AnalysisRecord[] }>(res);
  },

  async createAnalysis(
    session: ActiveSession,
    payload: {
      label: string;
      originalName: string;
      arabicText: string;
      transcriptionMethod: string;
      transcriptionStatus: 'PROPOSEE' | 'SAISIE_DIRECTE' | 'VALIDEE';
      notes: string;
      options?: NormalizationOptions;
    }
  ) {
    const res = await fetch('/api/v1/analyses', {
      method: 'POST',
      headers: makeHeaders(session),
      body: JSON.stringify(payload),
    });
    return handleResponse<AnalysisRecord>(res);
  },

  async validateTranscription(session: ActiveSession, id: string) {
    const res = await fetch(`/api/v1/analyses/${encodeURIComponent(id)}/validate-transcription`, {
      method: 'POST',
      headers: makeHeaders(session),
    });
    return handleResponse<AnalysisRecord>(res);
  },

  async duplicateAnalysis(session: ActiveSession, id: string) {
    const res = await fetch(`/api/v1/analyses/${encodeURIComponent(id)}/duplicate`, {
      method: 'POST',
      headers: makeHeaders(session),
    });
    return handleResponse<AnalysisRecord>(res);
  },

  async archiveAnalysis(session: ActiveSession, id: string, archived: boolean) {
    const res = await fetch(`/api/v1/analyses/${encodeURIComponent(id)}/archive`, {
      method: 'PATCH',
      headers: makeHeaders(session),
      body: JSON.stringify({ archived }),
    });
    return handleResponse<AnalysisRecord>(res);
  },

  async deleteAnalysis(session: ActiveSession, id: string) {
    const res = await fetch(`/api/v1/analyses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: makeHeaders(session),
    });
    return handleResponse<AnalysisRecord>(res);
  },

  async restoreAnalysis(session: ActiveSession, id: string) {
    const res = await fetch(`/api/v1/analyses/${encodeURIComponent(id)}/restore`, {
      method: 'POST',
      headers: makeHeaders(session),
    });
    return handleResponse<AnalysisRecord>(res);
  },

  async getElements(session: ActiveSession) {
    const res = await fetch('/api/v1/elements', { headers: makeHeaders(session) });
    return handleResponse<{ elements: ElementCorrespondence[] }>(res);
  },

  async updateElement(
    session: ActiveSession,
    code: ElementCode,
    payload: Partial<ElementCorrespondence> & { reason: string }
  ) {
    const res = await fetch(`/api/v1/elements/${code}`, {
      method: 'PUT',
      headers: makeHeaders(session),
      body: JSON.stringify(payload),
    });
    return handleResponse<{ element: ElementCorrespondence; elements: ElementCorrespondence[] }>(
      res
    );
  },

  async getKnowledge(session: ActiveSession) {
    const res = await fetch('/api/v1/knowledge', { headers: makeHeaders(session) });
    return handleResponse<{ articles: KnowledgeArticle[] }>(res);
  },

  async createArticle(session: ActiveSession, payload: Partial<KnowledgeArticle>) {
    const res = await fetch('/api/v1/knowledge', {
      method: 'POST',
      headers: makeHeaders(session),
      body: JSON.stringify(payload),
    });
    return handleResponse<KnowledgeArticle>(res);
  },

  async updateArticle(session: ActiveSession, id: string, payload: Partial<KnowledgeArticle>) {
    const res = await fetch(`/api/v1/knowledge/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: makeHeaders(session),
      body: JSON.stringify(payload),
    });
    return handleResponse<KnowledgeArticle>(res);
  },

  async getAudit(session: ActiveSession) {
    const res = await fetch('/api/v1/audit', { headers: makeHeaders(session) });
    return handleResponse<{ auditLogs: AuditLogEntry[] }>(res);
  },

  async runTests(session: ActiveSession) {
    const res = await fetch('/api/v1/tests', { headers: makeHeaders(session) });
    return handleResponse<{
      activeVersion: string;
      compatibilityVersion: string;
      executedAt: string;
      passedCount: number;
      totalCount: number;
      results: QualityTestCase[];
    }>(res);
  },

  async exportBackup(session: ActiveSession) {
    const res = await fetch('/api/v1/export/backup', { headers: makeHeaders(session) });
    return handleResponse<StoreSnapshot>(res);
  },

  async restoreBackup(session: ActiveSession, snapshot: StoreSnapshot) {
    const res = await fetch('/api/v1/export/restore', {
      method: 'POST',
      headers: makeHeaders(session),
      body: JSON.stringify(snapshot),
    });
    return handleResponse<{ restored: boolean; analysesCount: number }>(res);
  },
};
