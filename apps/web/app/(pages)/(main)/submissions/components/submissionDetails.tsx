'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Popconfirm } from '@/app/(pages)/(main)/components/popconfirm';
import type { JsonValue } from '@agent-party-time/execution-contract';
import { type SubmissionWorkspaceSnapshot } from '@/contracts/submissions/workspace';
import { CleanupInteractionPanel } from './cleanupInteraction';
import { AddSubmissionItems } from './addSubmissionItems';
import type { UpdateSubmissionInput } from '@/contracts/submissions/submission';
import {
  changeDetailEdit,
  changedDetailFields,
  type DetailEdits,
} from './submissionDetailDraft';

export function SubmissionDetails({
  feedback,
  onDismiss,
  onCloseSubmission,
  onResolveCleanupInteraction,
  onRetryCleanup,
  snapshot,
  updateDetails,
  updating,
}: {
  feedback: ReactNode;
  onDismiss: () => void;
  onCloseSubmission: () => void;
  onResolveCleanupInteraction: (
    interactionId: string,
    expectedVersion: number,
    resolution: JsonValue,
  ) => void;
  onRetryCleanup: (cleanupId: string, expectedVersion: number) => void;
  snapshot: SubmissionWorkspaceSnapshot;
  updateDetails: (
    input: Omit<UpdateSubmissionInput, 'mutationId'>,
    onSaved: () => void,
  ) => void;
  updating: boolean;
}) {
  const view = snapshot.submission;
  const submission = view.submission;
  const dialog = useRef<HTMLDialogElement>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [edits, setEdits] = useState<DetailEdits>({});
  const title = edits.title?.value ?? submission.title;
  const requirementDescription =
    edits.description?.value ?? submission.requirementDescription;
  const editable = view.availableActions.includes('EDIT_DETAILS');
  const editableTargetBranches = view.items.filter((item) =>
    item.availableActions.includes('EDIT_TARGET_BRANCH'),
  );
  const changes = changedDetailFields(view, edits);
  const conflicts = changes.filter((field) => field.conflict);
  const canSave = editable || editableTargetBranches.length > 0;
  const saveDisabled = updating || !changes.length || Boolean(conflicts.length);
  function changeField(key: string, current: string, value: string) {
    setEdits((previous) => changeDetailEdit(previous, key, current, value));
  }
  const showCleanup = snapshot.cleanups.some(
    (cleanup) => cleanup.reason === 'SUBMISSION_CLOSED',
  );
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const opener = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="submission-details-title"
      className="collab-dialog collab-submission-drawer"
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onDismiss();
      }}
    >
      <header>
        <div>
          <h2 id="submission-details-title">提测单详情</h2>
          <p>{submission.title}</p>
        </div>
        <button
          autoFocus
          aria-label="关闭提测单详情"
          onClick={onDismiss}
          type="button"
        >
          ×
        </button>
      </header>
      <div className="collab-dialog__body">
        {feedback}
        {conflicts.length > 0 && (
          <section
            className="collab-draft-conflicts"
            aria-label="提测信息编辑冲突"
          >
            <h3>提测信息已更新，请核对你的修改</h3>
            {conflicts.map((field) => (
              <div key={field.key}>
                <strong>
                  {field.label}
                  {!field.editable && '（已不可编辑）'}
                </strong>
                <p>最新值：{field.current}</p>
                <p>你的修改：{field.value}</p>
                <button
                  type="button"
                  onClick={() =>
                    changeField(field.key, field.current, field.current)
                  }
                >
                  采用最新值
                </button>
                {field.editable && (
                  <button
                    type="button"
                    onClick={() =>
                      setEdits((previous) => ({
                        ...previous,
                        [field.key]: {
                          original: field.current,
                          value: field.value,
                        },
                      }))
                    }
                  >
                    保留我的修改
                  </button>
                )}
              </div>
            ))}
          </section>
        )}
        <dl className="collab-submission-facts">
          <div>
            <dt>项目</dt>
            <dd>{view.projectName}</dd>
          </div>
          <div>
            <dt>协作模式</dt>
            <dd>
              {submission.mode === 'PERSON_AGENT'
                ? '统一协作（创建后固定）'
                : '按工程协作（创建后固定）'}
            </dd>
          </div>
          <div>
            <dt>提测状态</dt>
            <dd>{submission.status === 'ACTIVE' ? '进行中' : '已关闭'}</dd>
          </div>
          {!editable && (
            <div>
              <dt>需求说明</dt>
              <dd>{submission.requirementDescription}</dd>
            </div>
          )}
          <div>
            <dt>测试负责人</dt>
            <dd>{view.tester.displayName}</dd>
          </div>
          <div>
            <dt>创建时间</dt>
            <dd>{formatDateTime(submission.createdAt)}</dd>
          </div>
        </dl>
        {canSave ? (
          <form
            className="collab-form"
            id="collab-submission-details-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (saveDisabled) return;
              const targetBranches = editableTargetBranches.flatMap((item) => {
                const value = edits[item.id]?.value;
                return value !== undefined && value !== item.targetBranch
                  ? [{ submissionItemId: item.id, targetBranch: value }]
                  : [];
              });
              updateDetails(
                {
                  expectedVersion: submission.version,
                  title,
                  requirementDescription,
                  targetBranches,
                },
                () => setEdits({}),
              );
            }}
          >
            {editable ? (
              <>
                <label>
                  <span>提测标题</span>
                  <input
                    disabled={updating}
                    maxLength={160}
                    onChange={(event) =>
                      changeField('title', submission.title, event.target.value)
                    }
                    required
                    value={title}
                  />
                </label>
                <label>
                  <span>需求说明</span>
                  <textarea
                    disabled={updating}
                    maxLength={8_000}
                    onChange={(event) =>
                      changeField(
                        'description',
                        submission.requirementDescription,
                        event.target.value,
                      )
                    }
                    required
                    rows={4}
                    value={requirementDescription}
                  />
                </label>
              </>
            ) : (
              <small>可以修改自己负责且尚未锁定的工程目标分支。</small>
            )}
          </form>
        ) : null}
        <div className="collab-submission-projects">
          <div className="collab-submission-projects__heading">
            <h3>
              提测工程 <span>{view.items.length}</span>
            </h3>
            {view.availableActions.includes('ADD_ITEMS') ? (
              <AddSubmissionItems key={submission.id} view={view} />
            ) : null}
          </div>
          <table aria-label="提测工程配置">
            <thead>
              <tr>
                <th>工程</th>
                <th>开发负责人</th>
                <th>目标分支</th>
                <th>测试环境</th>
                {showCleanup && <th>清理状态</th>}
              </tr>
            </thead>
            <tbody>
              {view.items.map((item) => {
                const cleanup = snapshot.cleanups.find(
                  (candidate) =>
                    candidate.reason === 'SUBMISSION_CLOSED' &&
                    candidate.submissionItemId === item.id,
                );
                const cleanupInteraction = cleanup
                  ? snapshot.cleanupInteractions.find(
                      (candidate) => candidate.cleanupId === cleanup.id,
                    )
                  : undefined;
                return (
                  <tr key={item.id}>
                    <td data-label="工程">{item.engineering.name}</td>
                    <td data-label="负责人">
                      {item.responsibleUser.displayName}
                    </td>
                    <td data-label="目标分支">
                      {item.availableActions.includes('EDIT_TARGET_BRANCH') ? (
                        <input
                          aria-label={`${item.engineering.name}目标分支`}
                          className="collab-table-input"
                          disabled={updating}
                          form="collab-submission-details-form"
                          maxLength={240}
                          onChange={(event) =>
                            changeField(
                              item.id,
                              item.targetBranch,
                              event.target.value,
                            )
                          }
                          required
                          value={edits[item.id]?.value ?? item.targetBranch}
                        />
                      ) : (
                        <code>{item.targetBranch}</code>
                      )}
                    </td>
                    <td data-label="环境">{item.environment.name}</td>
                    {showCleanup && (
                      <td data-label="清理状态">
                        <div className="collab-submission-deployment">
                          {cleanup ? (
                            <small>{cleanup.presentation.statusLabel}</small>
                          ) : (
                            '—'
                          )}
                          {cleanup && cleanupInteraction ? (
                            <CleanupInteractionPanel
                              cleanupVersion={cleanup.version}
                              interaction={cleanupInteraction}
                              onResolve={onResolveCleanupInteraction}
                              pending={updating}
                            />
                          ) : null}
                          {cleanup?.availableActions.includes(
                            'RETRY_CLEANUP',
                          ) ? (
                            <button
                              disabled={updating}
                              onClick={() =>
                                onRetryCleanup(cleanup.id, cleanup.version)
                              }
                              type="button"
                            >
                              重试清理
                            </button>
                          ) : null}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {submission.status === 'ACTIVE' &&
        view.items.some((item) => item.technical) ? (
          <p className="collab-submission-config-note">
            部署配置与工程同步。已开始修复的缺陷保留原配置。
          </p>
        ) : null}
      </div>
      <footer className="collab-submission-drawer__footer">
        {submission.status === 'ACTIVE' &&
          submission.testerUserId === snapshot.currentUser.id && (
            <div className="collab-submission-drawer__close">
              <Popconfirm
                label="关闭提测单"
                title="确认关闭提测单？"
                description="关闭后将释放测试环境，并开始清理本地资源。"
                confirmLabel="确认关闭"
                pendingLabel="正在关闭…"
                open={confirmClose}
                onOpenChange={setConfirmClose}
                pending={updating}
                disabled={!view.availableActions.includes('CLOSE')}
                onConfirm={() => {
                  setConfirmClose(false);
                  onCloseSubmission();
                }}
              />
              {!view.availableActions.includes('CLOSE') && (
                <small>所有缺陷完成或取消、修复与更新结束后可关闭</small>
              )}
            </div>
          )}
        {canSave && (
          <button
            disabled={saveDisabled}
            form="collab-submission-details-form"
            type="submit"
          >
            {updating ? '正在保存…' : '保存提测信息'}
          </button>
        )}
      </footer>
    </dialog>
  );
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Shanghai',
  }).format(new Date(value));
}
