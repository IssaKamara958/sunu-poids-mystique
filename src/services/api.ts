import type {
  AbjadCalculationResult,
  AbjadVersion,
  AnalysisRecord,
  AuditLogEntry,
  DashboardMetrics,
  ElementCode,
  ElementCorrespondence,
  KnowledgeArticle,
  QualityTestCase,
  RoleDefinition,
  StoreSnapshot,
  UserAccount,
  UserRole,
} from '../../shared/types.ts';
import type { NormalizationOptions, TranscriptionProposal } from '../../shared/abjadEngine.ts';

export interface ActiveSession {
  userName: string;
  role: UserRole;
}

function makeHeaders(session: ActiveSession): HeadersInit {
  return {
    'Content-Type': 'application/json',
    'x-spm-role': session.role,
    'x-spm-user': encodeURIComponent(session.userName),
  };
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Erreur serveur (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // keep default message
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  async getRoles(session: ActiveSession) {
    const res = await fetch('/api/v1/roles', { headers: makeHeaders(session) });
    return handleResponse<{ roles: RoleDefinition[]; users: UserAccount[] }>(res);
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
