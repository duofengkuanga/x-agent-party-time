'use client';
import {
  BugStorageButton,
  StoredBugList,
  type BugStorageKind,
} from './bugStorage';
import { useWorkspaceMutation } from './useWorkspaceMutation';

import {
  archiveBugAction,
  archiveLinkedBugsAction,
  cancelBugAction,
  reopenBugAction,
  reviewLinkedBugsAction,
  restoreBugAction,
  unarchiveBugAction,
  unarchiveLinkedBugsAction,
  verifyBugAction,
} from '@/app/actions/submissions/lifecycle';
import { createClientId } from '@/app/(pages)/(main)/components/clientId';
import type { SubmissionWorkspaceSnapshot } from '@/contracts/submissions/workspace';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type ReactNode,
} from 'react';
import type { BugView } from '../../../../../../contracts/submissions/bug';
import type { BugFormDraft, BugOwnershipDraft } from './bugFormDraft';
import type {
  BugFeedbackIntent,
  Drawer,
  MainStage,
  UndoAction,
} from './boardModel';

import {
  STATUS_COLUMNS,
  TRANSIENT_NOTICE_MS,
  bugLabel,
  bugVersionOf,
  dragTransition,
  pendingDeliveryFor,
  verificationPassTransition,
} from './boardModel';

import { BugCard, LinkedReviewCard, UpdateBatchCard } from './bugCard';
import {
  linkedReviewPairFor,
  type LinkedReviewPair,
} from './testerDetailModel';

import { boardEntries } from './boardEntries';
import { ChoiceSelect } from '@/app/(pages)/(main)/components/choiceSelect';
import { BugDrawer } from './bugDrawer';
import { BugDeleteControl } from './bugDeleteControl';
import { BugReworkDialog } from './bugEditor';

const LAYOUT_STORAGE_KEY = 'agent-party-time:submission-board-layout';

const STORAGE_TRANSITIONS = {
  cancelled: {
    apply: cancelBugAction,
    undo: restoreBugAction,
    message: '已取消。',
    undoMessage: '已恢复到待修复。',
  },
  archived: {
    apply: archiveBugAction,
    undo: unarchiveBugAction,
    message: '已归档。',
    undoMessage: '已移出归档。',
  },
} as const;

export function BugBoard({
  onChanged,
  snapshot,
  renderOverview,
}: {
  onChanged: (revision: number, message: string | null) => void;
  snapshot: SubmissionWorkspaceSnapshot;
  renderOverview: (createBugButton: ReactNode) => ReactNode;
}) {
  const [drawer, setDrawer] = useState<Drawer | null>(null);
  const reportDrafts = useRef(new Map<string, BugFormDraft>());
  const registeredOwnership = useRef<BugOwnershipDraft | null>(null);
  const reportDraftKey = drawer?.mode === 'edit' ? drawer.bugId : 'create';
  const saveReportDraft = useCallback(
    (draft: BugFormDraft) => {
      reportDrafts.current.set(reportDraftKey, draft);
    },
    [reportDraftKey],
  );
  const [storage, setStorage] = useState<BugStorageKind | null>(null);
  const [feedbackIntent, setFeedbackIntent] =
    useState<BugFeedbackIntent | null>(null);
  const [draggingBugId, setDraggingBugId] = useState<string | null>(null);
  const draggingBugIdRef = useRef<string | null>(null);
  const [dropTarget, setDropTarget] = useState<MainStage | null>(null);
  const [cancelDropActive, setCancelDropActive] = useState(false);
  const [archiveDropActive, setArchiveDropActive] = useState(false);
  const [undoAction, setUndoAction] = useState<UndoAction | null>(null);
  const { error, setError, pending, run } = useWorkspaceMutation(onChanged);
  const testerView =
    snapshot.currentUser.id === snapshot.submission.submission.testerUserId;
  const [itemId, setItemId] = useState('');
  const [mineOnly, setMineOnly] = useState(false);
  const [layout, setLayout] = useState<'stages' | 'columns'>('stages');
  useEffect(() => {
    if (window.localStorage.getItem(LAYOUT_STORAGE_KEY) === 'columns')
      setLayout('columns');
  }, []);
  function chooseLayout(value: typeof layout) {
    setLayout(value);
    window.localStorage.setItem(LAYOUT_STORAGE_KEY, value);
  }
  const entries = useMemo(
    () => boardEntries(snapshot, itemId),
    [snapshot, itemId],
  );
  const mine = entries.filter((entry) => entry.needsAttention);
  const visible = mineOnly ? mine : entries;
  const cancelledBugs = snapshot.bugs.filter(
    ({ stage }) => stage === 'CANCELLED',
  );
  const archivedBugs = snapshot.bugs.filter(({ archivedAt }) => archivedAt);
  const feedbackBug =
    snapshot.bugs.find(({ id }) => id === feedbackIntent?.bugId) ?? null;
  const feedbackPair = feedbackBug
    ? linkedReviewPairFor(feedbackBug, snapshot.bugs)
    : null;
  const draggingBug = snapshot.bugs.find(({ id }) => id === draggingBugId);

  useEffect(() => {
    if (!undoAction) return;
    const timeout = window.setTimeout(
      () => setUndoAction(null),
      TRANSIENT_NOTICE_MS,
    );
    return () => window.clearTimeout(timeout);
  }, [undoAction]);

  function draggedBugFrom(event: ReactDragEvent<HTMLElement>) {
    const bugId =
      event.dataTransfer.getData('application/x-submission-bug-id') ||
      draggingBugIdRef.current ||
      draggingBugId;
    return snapshot.bugs.find(({ id }) => id === bugId);
  }

  function clearDraggingBug() {
    draggingBugIdRef.current = null;
    setDraggingBugId(null);
    setDropTarget(null);
    setCancelDropActive(false);
    setArchiveDropActive(false);
  }

  function storeBug(bug: BugView, kind: BugStorageKind) {
    if (kind === 'cancelled' && bug.stage === 'REPAIRING') {
      setDrawer({ mode: 'view', bugId: bug.id });
      return;
    }
    const transition = STORAGE_TRANSITIONS[kind];
    const message = `${bugLabel(bug)} ${transition.message}`;
    run(
      () =>
        transition.apply(bug.id, {
          mutationId: createClientId(),
          expectedVersion: bug.version,
        }),
      null,
      (result) => {
        const version = bugVersionOf(result);
        if (!version) return;
        setUndoAction({
          message,
          successMessage: `${bugLabel(bug)} ${transition.undoMessage}`,
          command: () =>
            transition.undo(bug.id, {
              mutationId: createClientId(),
              expectedVersion: version,
            }),
        });
      },
    );
  }

  function archiveLinkedPair(pair: LinkedReviewPair) {
    const related =
      pair.frontend.id === pair.primary.id ? pair.backend : pair.frontend;
    const message = '前后端关联缺陷已归档。';
    run(
      () =>
        archiveLinkedBugsAction(pair.primary.id, {
          mutationId: createClientId(),
          expectedVersion: pair.primary.version,
          relatedExpectedVersion: related.version,
        }),
      null,
      (result) => {
        if (!result.ok || !('bugVersions' in result.result)) return;
        const [expectedVersion, relatedExpectedVersion] =
          result.result.bugVersions;
        setUndoAction({
          message,
          successMessage: '前后端关联缺陷已移出归档。',
          command: () =>
            unarchiveLinkedBugsAction(pair.primary.id, {
              mutationId: createClientId(),
              expectedVersion: expectedVersion!,
              relatedExpectedVersion: relatedExpectedVersion!,
            }),
        });
      },
    );
  }

  function dropBug(event: ReactDragEvent<HTMLElement>, stage: MainStage) {
    const bug = draggedBugFrom(event);
    if (!bug) return;
    const transition = dragTransition(bug, stage);
    if (!transition) return;
    event.preventDefault();
    clearDraggingBug();
    if (stage === 'DONE') {
      setDrawer({ mode: 'view', bugId: bug.id });
      return;
    }
    run(transition.command, transition.message);
  }

  return (
    <>
      {renderOverview(
        snapshot.availableActions.includes('CREATE_BUG') ? (
          <button
            aria-label="登记缺陷"
            className="collab-create-bug"
            disabled={pending}
            onClick={() => setDrawer({ mode: 'create' })}
            type="button"
          >
            ＋ 登记缺陷
          </button>
        ) : null,
      )}
      <section className="collab-board-section">
        <div className="collab-board-heading">
          <h2>缺陷看板</h2>
          <div
            className="collab-board-filters"
            role="group"
            aria-label="看板筛选"
          >
            <button
              type="button"
              aria-pressed={!mineOnly}
              onClick={() => setMineOnly(false)}
            >
              全部 <b>{entries.length}</b>
            </button>
            <button
              type="button"
              aria-pressed={mineOnly}
              onClick={() => setMineOnly(true)}
            >
              需我处理 <b>{mine.length}</b>
            </button>
          </div>
          {snapshot.submission.submission.mode === 'AGENT_PARTY' ? (
            <ChoiceSelect
              label="按工程筛选"
              value={itemId}
              options={[
                { value: '', label: '全部工程' },
                ...snapshot.submission.items.map((item) => ({
                  value: item.id,
                  label: item.engineering.name,
                })),
                ...(snapshot.bugs.some(
                  (bug) =>
                    !bug.submissionItemId &&
                    !bug.archivedAt &&
                    bug.stage !== 'CANCELLED',
                ) || itemId === 'unassigned'
                  ? [{ value: 'unassigned', label: '待分配工程' }]
                  : []),
              ]}
              onChange={setItemId}
            />
          ) : null}
          <div
            className="collab-board-layout"
            role="group"
            aria-label="看板布局"
          >
            <button
              type="button"
              aria-pressed={layout === 'stages'}
              onClick={() => chooseLayout('stages')}
            >
              纵向阶段
            </button>
            <button
              type="button"
              aria-pressed={layout === 'columns'}
              onClick={() => chooseLayout('columns')}
            >
              六列看板
            </button>
          </div>
          <div className="collab-board-heading__actions">
            <BugStorageButton
              kind="cancelled"
              count={cancelledBugs.length}
              draggingBug={draggingBug}
              active={cancelDropActive}
              setActive={setCancelDropActive}
              draggedBugFrom={draggedBugFrom}
              clearDraggingBug={clearDraggingBug}
              onOpen={() => setStorage('cancelled')}
              onStore={(bug) => storeBug(bug, 'cancelled')}
            />
            <BugStorageButton
              kind="archived"
              count={archivedBugs.length}
              draggingBug={draggingBug}
              active={archiveDropActive}
              setActive={setArchiveDropActive}
              draggedBugFrom={draggedBugFrom}
              clearDraggingBug={clearDraggingBug}
              onOpen={() => setStorage('archived')}
              onStore={(bug) => storeBug(bug, 'archived')}
            />
          </div>
        </div>
        {error ? (
          <div className="collab-banner collab-banner--error" role="alert">
            <span>{error}</span>
            <button onClick={() => setError(null)} type="button">
              ×
            </button>
          </div>
        ) : null}
        {undoAction ? (
          <div className="collab-banner" role="status">
            <span>{undoAction.message}</span>
            <button
              disabled={pending}
              onClick={() =>
                run(undoAction.command, undoAction.successMessage, () =>
                  setUndoAction(null),
                )
              }
              type="button"
            >
              撤销
            </button>
          </div>
        ) : null}
        <div
          className="collab-board"
          data-layout={layout}
          aria-label="缺陷状态看板"
          role="region"
          tabIndex={0}
        >
          {STATUS_COLUMNS.map((column) => {
            const cards = visible.filter(
              (entry) => entry.stage === column.status,
            );
            const acceptsDrop = Boolean(
              draggingBug && dragTransition(draggingBug, column.status),
            );
            return (
              <section
                aria-label={column.label}
                className="collab-column"
                key={column.status}
                data-drop-eligible={draggingBug ? acceptsDrop : undefined}
                data-drop-target={
                  acceptsDrop && dropTarget === column.status
                    ? 'true'
                    : undefined
                }
                onDragEnter={() => {
                  if (acceptsDrop) setDropTarget(column.status);
                }}
                onDragLeave={(event) => {
                  if (
                    event.relatedTarget instanceof Node &&
                    event.currentTarget.contains(event.relatedTarget)
                  )
                    return;
                  if (dropTarget === column.status) setDropTarget(null);
                }}
                onDragOver={(event) => {
                  if (!acceptsDrop) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = 'move';
                }}
                onDrop={(event) => dropBug(event, column.status)}
              >
                <header>
                  <span>
                    {acceptsDrop
                      ? column.status === 'REPAIRING'
                        ? '松开以提交修复'
                        : '松开以确认验收'
                      : column.note}
                  </span>
                  <h2>{column.label}</h2>
                  <b>{String(cards.length).padStart(2, '0')}</b>
                </header>
                <div className="collab-column__cards">
                  {cards.map((entry) => {
                    if (entry.kind === 'batch') {
                      const { batch, interactionId } = entry;
                      const engineeringType = snapshot.bugs.find(
                        ({ id }) => id === batch.entries[0]?.bugId,
                      )?.assignment?.engineeringType;
                      return (
                        <UpdateBatchCard
                          batch={batch}
                          engineeringType={
                            snapshot.submission.submission.mode ===
                            'AGENT_PARTY'
                              ? engineeringType
                              : undefined
                          }
                          key={batch.id}
                          onRespond={
                            interactionId
                              ? () => {
                                  setError(null);
                                  setDrawer({
                                    mode: 'batch',
                                    batchId: batch.id,
                                    interactionId,
                                  });
                                }
                              : undefined
                          }
                          onOpen={() =>
                            setDrawer({ mode: 'batch', batchId: batch.id })
                          }
                        />
                      );
                    }
                    if (entry.kind === 'bug') {
                      const { bug, interactionId } = entry;
                      const pair = testerView
                        ? linkedReviewPairFor(bug, snapshot.bugs)
                        : null;
                      const blockedReason = testerView
                        ? bug.linkedReview?.blockedReason
                        : null;
                      const draggable = Boolean(
                        (!pair &&
                          (dragTransition(bug, 'REPAIRING') ||
                            dragTransition(bug, 'DONE'))) ||
                        bug.availableActions.includes('CANCEL') ||
                        bug.availableActions.includes('ARCHIVE'),
                      );
                      const visual = snapshot.visualByBug[bug.id]!;
                      const pendingDelivery = pendingDeliveryFor(bug, snapshot);
                      return (
                        <BugCard
                          bug={bug}
                          unified={
                            snapshot.submission.submission.mode ===
                            'PERSON_AGENT'
                          }
                          deleteControl={
                            <BugDeleteControl
                              bug={bug}
                              className="collab-bug-card__delete"
                              error={error}
                              pending={pending}
                              run={run}
                              onClearError={() => setError(null)}
                            />
                          }
                          blockedReason={blockedReason}
                          draggable={!pending && draggable}
                          dragging={draggingBugId === bug.id}
                          eligibleAt={pendingDelivery?.eligibleAt}
                          key={bug.id}
                          onRespond={
                            interactionId
                              ? () => {
                                  setError(null);
                                  setDrawer({
                                    mode: 'view',
                                    bugId: bug.id,
                                    interactionId,
                                  });
                                }
                              : undefined
                          }
                          pending={pending}
                          onArchive={() => storeBug(bug, 'archived')}
                          onVerifyPass={() => {
                            const transition = verificationPassTransition(bug);
                            if (transition)
                              run(transition.command, transition.message);
                          }}
                          onDragEnd={() => {
                            clearDraggingBug();
                          }}
                          onDragStart={(event) => {
                            const dragPreview = document.createElement('span');
                            dragPreview.className = 'collab-bug-drag-preview';
                            dragPreview.setAttribute('aria-hidden', 'true');
                            dragPreview.textContent = '✊';
                            document.body.append(dragPreview);
                            event.dataTransfer.setDragImage(
                              dragPreview,
                              14,
                              14,
                            );
                            window.requestAnimationFrame(() =>
                              dragPreview.remove(),
                            );
                            draggingBugIdRef.current = bug.id;
                            setDraggingBugId(bug.id);
                            event.dataTransfer.effectAllowed = 'move';
                            event.dataTransfer.setData(
                              'application/x-submission-bug-id',
                              bug.id,
                            );
                          }}
                          onOpen={() => {
                            setError(null);
                            setDrawer({ mode: 'view', bugId: bug.id });
                          }}
                          onReopen={() => {
                            setError(null);
                            setFeedbackIntent({
                              bugId: bug.id,
                              kind: 'REOPEN',
                            });
                          }}
                          onRequestRework={() => {
                            setError(null);
                            setFeedbackIntent({
                              bugId: bug.id,
                              kind: 'VERIFY_FAIL',
                            });
                          }}
                          visual={visual}
                        />
                      );
                    }
                    const { pair } = entry;
                    return (
                      <LinkedReviewCard
                        backend={pair.backend}
                        frontend={pair.frontend}
                        key={pair.primary.id}
                        pending={pending}
                        onArchive={() => archiveLinkedPair(pair)}
                        onOpen={() => {
                          setError(null);
                          setDrawer({ mode: 'view', bugId: pair.primary.id });
                        }}
                        onVerifyPass={() => {
                          const other =
                            pair.frontend.id === pair.primary.id
                              ? pair.backend
                              : pair.frontend;
                          const formData = new FormData();
                          formData.set('mutationId', createClientId());
                          formData.set(
                            'expectedVersion',
                            String(pair.primary.version),
                          );
                          formData.set(
                            'relatedExpectedVersion',
                            String(other.version),
                          );
                          formData.set('decision', 'PASSED');
                          run(
                            () =>
                              reviewLinkedBugsAction(pair.primary.id, formData),
                            '前后端关联缺陷已完成本次验收。',
                          );
                        }}
                        onIssue={() => {
                          setError(null);
                          setFeedbackIntent({
                            bugId: pair.primary.id,
                            kind:
                              pair.column === 'DONE' ? 'REOPEN' : 'VERIFY_FAIL',
                          });
                        }}
                      />
                    );
                  })}
                  {cards.length === 0 ? (
                    <p className="collab-column__empty">
                      {mineOnly || itemId ? '无匹配卡片' : '暂无卡片'}
                    </p>
                  ) : null}
                </div>
              </section>
            );
          })}
        </div>

        {storage ? (
          <StoredBugList
            kind={storage}
            bugs={storage === 'cancelled' ? cancelledBugs : archivedBugs}
            onClose={() => setStorage(null)}
            onOpen={(bugId) => setDrawer({ mode: 'view', bugId })}
          />
        ) : null}
        {drawer ? (
          <BugDrawer
            drawer={drawer}
            error={error}
            pending={pending}
            run={run}
            savedDraft={reportDrafts.current.get(reportDraftKey) ?? null}
            preferredOwnership={registeredOwnership.current}
            onDraftChange={saveReportDraft}
            onClearError={() => setError(null)}
            onOpenBatch={(batchId) => {
              setError(null);
              setDrawer({ mode: 'batch', batchId });
            }}
            onChanged={(revision, message, registration) => {
              if (drawer.mode === 'create' || drawer.mode === 'edit')
                reportDrafts.current.delete(reportDraftKey);
              if (registration)
                registeredOwnership.current = registration.ownership;
              setDrawer(
                drawer.mode === 'create'
                  ? null
                  : drawer.mode === 'edit'
                    ? { mode: 'view', bugId: drawer.bugId }
                    : drawer,
              );
              onChanged(revision, message);
            }}
            onClose={() => setDrawer(null)}
            onEdit={(bugId) => setDrawer({ mode: 'edit', bugId })}
            onOpen={(bugId) => {
              setError(null);
              setDrawer({ mode: 'view', bugId });
            }}
            snapshot={snapshot}
          />
        ) : null}
        {feedbackBug && feedbackIntent ? (
          <BugReworkDialog
            bug={feedbackBug}
            pair={feedbackPair}
            error={error}
            kind={feedbackIntent.kind}
            onCancel={() => {
              setError(null);
              setFeedbackIntent(null);
            }}
            onSubmit={(formData) => {
              if (feedbackIntent.kind === 'VERIFY_FAIL')
                formData.set('result', 'FAILED');
              run(
                () =>
                  feedbackPair?.ready
                    ? reviewLinkedBugsAction(feedbackBug.id, formData)
                    : feedbackIntent.kind === 'VERIFY_FAIL'
                      ? verifyBugAction(feedbackBug.id, formData)
                      : reopenBugAction(feedbackBug.id, formData),
                feedbackPair?.ready
                  ? '已按所选归属提交返修，未选中的待验证缺陷继续等待。'
                  : `${bugLabel(feedbackBug)} 已带反馈重新进入修复。`,
                () => setFeedbackIntent(null),
              );
            }}
            pending={pending}
          />
        ) : null}
      </section>
    </>
  );
}
