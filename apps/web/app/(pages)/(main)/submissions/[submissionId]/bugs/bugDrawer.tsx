'use client';

import { useEffect, useState } from 'react';
import type {
  BugFormDraft,
  BugOwnershipDraft,
  BugRegistration,
} from './bugFormDraft';
import type { SubmissionWorkspaceSnapshot } from '@/contracts/submissions/workspace';
import type { Drawer } from './boardModel';
import { drawerTitle, bugLabel, bugScopeLabel } from './boardModel';

import { UpdateBatchDetails } from './updateDetails';
import { BugDetail } from './bugDetail';
import { BugForm } from './bugEditor';
import { BugDeleteControl } from './bugDeleteControl';
import { TesterBugDetail, type RunTesterAction } from './testerBugDetail';
import { linkedReviewPairFor, testerBugStatus } from './testerDetailModel';

export function BugDrawer({
  drawer,
  error,
  onChanged,
  onClose,
  onEdit,
  onOpen,
  onOpenBatch,
  onClearError,
  run,
  pending,
  snapshot,
  savedDraft,
  preferredOwnership,
  onDraftChange,
}: {
  drawer: Drawer;
  error: string | null;
  onChanged: (
    revision: number,
    message: string,
    registration?: BugRegistration,
  ) => void;
  onClose: () => void;
  onEdit: (bugId: string) => void;
  onOpen: (bugId: string) => void;
  onOpenBatch: (batchId: string) => void;
  onClearError: () => void;
  run: RunTesterAction;
  pending: boolean;
  snapshot: SubmissionWorkspaceSnapshot;
  savedDraft: BugFormDraft | null;
  preferredOwnership: BugOwnershipDraft | null;
  onDraftChange: (draft: BugFormDraft) => void;
}) {
  const [formSaving, setFormSaving] = useState(false);
  const interactionId =
    drawer.mode === 'view' || drawer.mode === 'batch'
      ? drawer.interactionId
      : undefined;
  useEffect(() => {
    if (!interactionId) return;
    const record = document.getElementById(`interaction-${interactionId}`);
    record
      ?.querySelector<HTMLElement>(
        'input:not(:disabled), textarea:not(:disabled), button:not(:disabled)',
      )
      ?.focus();
  }, [interactionId]);
  const bug =
    drawer.mode === 'create' || drawer.mode === 'batch'
      ? null
      : (snapshot.bugs.find(({ id }) => id === drawer.bugId) ?? null);
  const batch =
    drawer.mode === 'batch'
      ? (snapshot.updateBatches.find(({ id }) => id === drawer.batchId) ?? null)
      : null;
  const summaryOnly =
    snapshot.submission.submission.testerUserId === snapshot.currentUser.id;
  const pair =
    summaryOnly && bug ? linkedReviewPairFor(bug, snapshot.bugs) : null;
  if (drawer.mode !== 'create' && drawer.mode !== 'batch' && !bug) return null;
  if (drawer.mode === 'batch' && !batch) return null;
  const viewing = drawer.mode === 'view' || drawer.mode === 'batch';
  return (
    <div
      className="collab-dialog-backdrop collab-drawer-scrim"
      role="presentation"
    >
      <section
        aria-label={
          drawer.mode === 'batch'
            ? '统一更新批次详情'
            : drawerTitle(drawer.mode, bug)
        }
        aria-modal="true"
        className={`collab-dialog collab-bug-drawer${drawer.mode === 'view' ? (summaryOnly ? ' collab-bug-drawer--tester' : ' collab-bug-drawer--developer collab-bug-drawer--split') : drawer.mode === 'batch' ? ' collab-bug-drawer--developer' : ' collab-bug-drawer--form'}`}
        role="dialog"
      >
        <header className={viewing ? 'collab-bug-drawer__chrome' : undefined}>
          {drawer.mode === 'view' && bug ? (
            <div className="collab-bug-drawer__heading">
              {!summaryOnly ? (
                <small>
                  {bugLabel(bug)} · {bug.presentation.stageLabel}
                </small>
              ) : null}
              <h2>
                {summaryOnly
                  ? '缺陷详情'
                  : bug.report.description.slice(0, 120)}
              </h2>
              {summaryOnly ? (
                <div className="collab-tester-detail__meta">
                  {pair?.ready ? <span>前端＋后端 · 同一问题</span> : null}
                  {!pair?.ready && bug.assignment ? (
                    <>
                      <span>
                        {bugScopeLabel(
                          bug,
                          snapshot.submission.submission.mode ===
                            'PERSON_AGENT',
                        )}
                      </span>
                      <span>
                        负责人：{bug.assignment.responsibleUser.displayName}
                      </span>
                    </>
                  ) : null}
                  <span className="collab-tester-detail__stage">
                    {bug.presentation.stageLabel}
                  </span>
                  <span aria-live="polite">
                    {bug.linkedReview?.blockedReason ??
                      (pair?.ready
                        ? pair.column === 'DONE'
                          ? '前后端均已完成，可按本次问题归属重新打开。'
                          : '前后端均已就绪，可以验证完整问题。'
                        : testerBugStatus(bug, snapshot))}
                  </span>
                </div>
              ) : null}
            </div>
          ) : viewing ? (
            <div className="collab-bug-drawer__heading">
              <h2>{batch!.engineeringName} · 统一更新</h2>
            </div>
          ) : (
            <div>
              {bug ? <small>{bugLabel(bug)}</small> : null}
              <h2>{drawerTitle(drawer.mode, bug)}</h2>
            </div>
          )}
          <div className="collab-bug-drawer__chrome-actions">
            <button
              aria-label="关闭详情抽屉"
              disabled={pending || formSaving}
              onClick={onClose}
              type="button"
            >
              ×
            </button>
          </div>
        </header>
        {drawer.mode === 'view' && bug ? (
          <BugDeleteControl
            key={`delete-${bug.id}`}
            bug={bug}
            error={error}
            pending={pending}
            run={run}
            onClearError={onClearError}
            onDeleted={onClose}
          />
        ) : null}
        {drawer.mode === 'batch' ? (
          <UpdateBatchDetails
            batch={batch!}
            interactionId={interactionId}
            onChanged={onChanged}
            onOpen={onOpen}
          />
        ) : drawer.mode === 'view' && summaryOnly ? (
          <TesterBugDetail
            key={bug!.id}
            bug={bug!}
            error={error}
            onClearError={onClearError}
            onEdit={() => onEdit(bug!.id)}
            onOpen={onOpen}
            pending={pending}
            run={run}
            snapshot={snapshot}
          />
        ) : drawer.mode === 'view' ? (
          <BugDetail
            key={bug!.id}
            bug={bug!}
            interactionId={interactionId}
            onOpen={onOpen}
            onChanged={onChanged}
            onOpenBatch={onOpenBatch}
            onEdit={
              bug!.availableActions.some((action) =>
                ['EDIT_REPORT', 'ASSIGN'].includes(action),
              )
                ? () => onEdit(bug!.id)
                : null
            }
            snapshot={snapshot}
          />
        ) : (
          <BugForm
            key={bug?.id ?? 'create'}
            bug={bug}
            onCancel={onClose}
            onChanged={onChanged}
            snapshot={snapshot}
            savedDraft={savedDraft}
            preferredOwnership={preferredOwnership}
            onDraftChange={onDraftChange}
            onSavingChange={setFormSaving}
          />
        )}
      </section>
    </div>
  );
}
