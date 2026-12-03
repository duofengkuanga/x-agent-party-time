'use client';

import { createClientId } from '@/app/(pages)/(main)/components/clientId';
import type { SubmissionWorkspaceSnapshot as SubmissionWorkspaceSnapshot } from '@/contracts/submissions/workspace';
import {
  verifyBugAction,
  type BugLifecycleActionResult,
  type LinkedBugArchiveActionResult,
  type LinkedBugReviewActionResult,
} from '@/app/actions/submissions/lifecycle';
import { type RepairActionResult } from '@/app/actions/submissions/repair';
import { type UpdateActionResult } from '@/app/actions/submissions/update';
import type { BugView } from '../../../../../../contracts/submissions/bug';
import {
  requestRepairAction,
  type BugActionResult,
  type DeleteBugActionResult,
} from '../../../../../actions/submissions/bugs';

export const STATUS_COLUMNS = [
  { status: 'WAITING_FOR_REPAIR', label: '待修复', note: '录入' },
  { status: 'REPAIRING', label: '修复中', note: '修复' },
  { status: 'WAITING_FOR_UPDATE', label: '待更新', note: '批次' },
  { status: 'UPDATING', label: '更新中', note: '交付' },
  { status: 'WAITING_FOR_VERIFICATION', label: '待验证', note: '测试' },
  { status: 'DONE', label: '已完成', note: '完成' },
] as const;

export const TRANSIENT_NOTICE_MS = 3_000;

export type MainStage = (typeof STATUS_COLUMNS)[number]['status'];

export type Drawer =
  | { mode: 'create' }
  | { mode: 'edit'; bugId: string }
  | { mode: 'view'; bugId: string; interactionId?: string }
  | { mode: 'batch'; batchId: string; interactionId?: string };

export type WorkspaceActionResult =
  | BugActionResult
  | DeleteBugActionResult
  | RepairActionResult
  | UpdateActionResult
  | BugLifecycleActionResult
  | LinkedBugArchiveActionResult
  | LinkedBugReviewActionResult;

export type UndoAction = {
  message: string;
  successMessage: string;
  command: () => Promise<WorkspaceActionResult>;
};

export type BugFeedbackIntent = {
  bugId: string;
  kind: 'VERIFY_FAIL' | 'REOPEN';
};

export function dragTransition(bug: BugView, target: MainStage) {
  if (
    target === 'REPAIRING' &&
    bug.stage === 'WAITING_FOR_REPAIR' &&
    bug.availableActions.includes('REQUEST_REPAIR')
  )
    return {
      command: () =>
        requestRepairAction(bug.id, {
          mutationId: createClientId(),
          expectedVersion: bug.version,
        }),
      message: `${bugLabel(bug)} 已提交自动修复。`,
    };
  if (target === 'DONE') return verificationPassTransition(bug);
  return null;
}

export function verificationPassTransition(bug: BugView) {
  if (
    bug.stage === 'WAITING_FOR_VERIFICATION' &&
    bug.availableActions.includes('VERIFY_PASS')
  )
    return {
      command: () => {
        const formData = new FormData();
        formData.set('mutationId', createClientId());
        formData.set('expectedVersion', String(bug.version));
        formData.set('result', 'PASSED');
        return verifyBugAction(bug.id, formData);
      },
      message: `${bugLabel(bug)} 已验证完成。`,
    };
  return null;
}

export function drawerTitle(mode: Drawer['mode'], bug: BugView | null): string {
  if (mode === 'create') return '登记缺陷';
  if (mode === 'edit') return '编辑缺陷';
  if (mode === 'batch') return '统一更新批次详情';
  return bug?.report.description.slice(0, 120) ?? '缺陷详情';
}

export function bugLabel(bug: BugView): string {
  return `缺陷-${String(bug.shortId).padStart(3, '0')}`;
}

export function pendingDeliveryFor(bug: BugView, snapshot: SubmissionWorkspaceSnapshot) {
  if (bug.stage !== 'WAITING_FOR_UPDATE') return undefined;
  if (
    snapshot.updateBatches.some(
      (batch) =>
        batch.state !== 'COMPLETED' &&
        batch.entries.some((entry) => entry.bugId === bug.id),
    )
  )
    return undefined;
  const submissionItemId = bug.assignment?.submissionItemId;
  return submissionItemId
    ? snapshot.pendingDeliveries.find(
        (candidate) => candidate.submissionItemId === submissionItemId,
      )
    : undefined;
}

export function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  if (totalSeconds <= 0) return '等待更新通道';
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) return `${seconds} 秒后开始更新`;
  if (seconds === 0) return `${minutes} 分钟后开始更新`;
  return `${minutes} 分 ${seconds} 秒后开始更新`;
}

export function formatBytes(value: number): string {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${Math.ceil(value / 1024)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

export function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Shanghai',
  }).format(new Date(value));
}

export function engineeringTypeLabel(
  engineeringType?: NonNullable<BugView['assignment']>['engineeringType'],
): string {
  if (!engineeringType) return '待分配';
  return engineeringType === 'FRONTEND' ? '前端' : '后端';
}

export function validationLabel(status: 'PASSED' | 'FAILED' | 'SKIPPED'): string {
  return {
    PASSED: '通过',
    FAILED: '失败',
    SKIPPED: '跳过',
  }[status];
}

export function bugScopeLabel(bug: BugView, unified: boolean): string {
  if (unified) return '整单统一处理';
  if (!bug.assignment) return '待分配';
  return `${engineeringTypeLabel(bug.assignment.engineeringType)} · ${bug.assignment.engineeringName}`;
}

export function stopCardAction(action: () => void) {
  return (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    action();
  };
}

export function bugVersionOf(result: WorkspaceActionResult): number | null {
  return result.ok && 'bugVersion' in result.result ? result.result.bugVersion : null;
}
