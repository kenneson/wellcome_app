import { Report, ReportReason, ReportStatus, ReportTargetType } from '@prisma/client';

export interface CreateReportDTO {
    reporterId: string;
    targetType: ReportTargetType;
    targetId: string;
    reason: ReportReason;
    details?: string | null;
}

// Denúncia com contexto legível para o painel admin.
export interface ReportWithContext extends Report {
    reporterName: string | null;
    targetLabel: string;   // título do evento / nome do usuário / texto da avaliação
    targetDetail: string;  // contexto extra (anfitrião, autor + evento)
    /** Who answers for the reported content, or null when it no longer exists. */
    author: { id: string; fullName: string | null; suspendedAt: Date | null } | null;
}

export interface ModerationRepository {
    /** False when the target doesn't exist or the reporter can't see it. */
    canReport(reporterId: string, targetType: ReportTargetType, targetId: string): Promise<boolean>;
    setSuspension(userId: string, reason: string | null): Promise<boolean>;
    deleteReview(reviewId: string): Promise<boolean>;
    findEventHostId(eventId: string): Promise<string | null>;
    createReport(data: CreateReportDTO): Promise<Report>;
    listReports(status?: ReportStatus): Promise<ReportWithContext[]>;
    resolveReport(id: string, reviewerId: string, status: ReportStatus): Promise<boolean>;
    blockUser(blockerId: string, blockedId: string): Promise<void>;
    unblockUser(blockerId: string, blockedId: string): Promise<void>;
    listBlockedIds(blockerId: string): Promise<string[]>;
    /** People this user blocked or was blocked by: neither side should meet the other. */
    listIdsBlockedEitherWay(userId: string): Promise<string[]>;
    isBlockedEitherWay(userId: string, otherId: string): Promise<boolean>;
}
