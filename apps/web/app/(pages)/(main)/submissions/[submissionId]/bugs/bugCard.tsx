'use client';

import {
  useEffect,
  useState,
  type DragEvent as ReactDragEvent,
  type ReactNode,
} from 'react';
import type { SubmissionVisualPresentation } from '@/contracts/shared';
import type { UpdateBatchView } from '@/contracts/submissions/update';
import type { BugView } from '../../../../../../contracts/submissions/bug';
import {
  bugLabel,
  bugScopeLabel,
  engineeringTypeLabel,
  stopCardAction,
  formatCountdown,
} from './boardModel';
import { PassConfirmButton } from './passConfirmButton';

export function BugCard({
  blockedReason,
  bug,
  deleteControl,
  draggable,
  dragging,
  eligibleAt,
  onDragEnd,
  onDragStart,
  onArchive,
  onOpen,
  onRespond,
  onReopen,
  onRequestRework,
  onVerifyPass,
  pending,
  unified,
  visual,
}: {
  blockedReason?: string | null;
  bug: BugView;
  deleteControl: ReactNode;
  draggable: boolean;
  dragging: boolean;
  eligibleAt?: string;
  onDragEnd: () => void;
  onDragStart: (event: ReactDragEvent<HTMLElement>) => void;
  onArchive: () => void;
  onOpen: () => void;
  onRespond?: () => void;
  onReopen: () => void;
  onRequestRework: () => void;
  onVerifyPass: () => void;
  pending: boolean;
  unified: boolean;
  visual: SubmissionVisualPresentation;
}) {
  return (
    <article
      className={`collab-bug-card${draggable ? ' collab-bug-card--draggable' : ''}`}
      data-dragging={dragging ? 'true' : undefined}
      data-stage={bug.stage}
      data-visual-state={visual.state}
      draggable={draggable}
      onDragEnd={onDragEnd}
      onDragStart={onDragStart}
    >
      <button
        aria-label={`${bug.report.description.slice(0, 120)}，${unified ? bugScopeLabel(bug, unified) : engineeringTypeLabel(bug.assignment?.engineeringType)}，${visual.label}`}
        className="collab-bug-card__open"
        onClick={onOpen}
        type="button"
      />
      <CardStatus
        label={bugLabel(bug)}
        status={visual.label}
        symbol={visual.symbol}
      />
      <h3>{bug.report.description}</h3>
      {blockedReason ? (
        <p className="collab-bug-card__blocked">{blockedReason}</p>
      ) : null}
      <footer className="collab-bug-card__footer">
        <small className="collab-bug-card__type">
          {bugScopeLabel(bug, unified)}
        </small>
        <div className="collab-bug-card__footer-end">
          {eligibleAt ? (
            <span className="collab-bug-card__countdown">
              <UpdateCountdown eligibleAt={eligibleAt} />
            </span>
          ) : null}
          {onRespond ||
          bug.availableActions.some((action) =>
            ['DELETE', 'VERIFY_PASS', 'VERIFY_FAIL', 'REOPEN'].includes(action),
          ) ? (
            <div
              aria-busy={pending}
              className={`collab-bug-card__actions${bug.availableActions.includes('VERIFY_PASS') ? ' collab-bug-card__verification' : ''}`}
            >
              {onRespond ? (
                <button
                  disabled={pending}
                  onClick={onRespond}
                  type="button"
                  className="collab-bug-card__respond"
                >
                  {visual.state === 'NEEDS_APPROVAL' ? '处理审批' : '回答问题'}
                </button>
              ) : null}
              {deleteControl}
              {bug.availableActions.includes('VERIFY_PASS') ? (
                <PassConfirmButton
                  disabled={pending}
                  message="确认这张缺陷已通过测试？"
                  onConfirm={onVerifyPass}
                />
              ) : null}
              {bug.availableActions.includes('VERIFY_FAIL') ? (
                <button
                  disabled={pending}
                  onClick={stopCardAction(onRequestRework)}
                  type="button"
                >
                  还有问题
                </button>
              ) : null}
              {bug.availableActions.includes('REOPEN') ? (
                <button
                  disabled={pending}
                  onClick={stopCardAction(onReopen)}
                  type="button"
                >
                  重新打开
                </button>
              ) : null}
              {bug.availableActions.includes('ARCHIVE') ? (
                <button
                  disabled={pending}
                  onClick={stopCardAction(onArchive)}
                  type="button"
                >
                  归档
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </footer>
    </article>
  );
}

export function LinkedReviewCard({
  backend,
  frontend,
  onOpen,
  onIssue,
  onArchive,
  onVerifyPass,
  pending,
}: {
  backend: BugView;
  frontend: BugView;
  onOpen: () => void;
  onIssue: () => void;
  onArchive: () => void;
  onVerifyPass: () => void;
  pending: boolean;
}) {
  const review = frontend.linkedReview!;
  const waiting = review.column === 'WAITING_FOR_VERIFICATION';
  return (
    <article
      className="collab-bug-card collab-linked-review-card"
      data-stage={waiting ? 'WAITING_FOR_VERIFICATION' : 'DONE'}
      data-visual-state="IDLE"
    >
      <button
        aria-label={`${frontend.report.description.slice(0, 120)}，前端和后端关联缺陷详情`}
        className="collab-bug-card__open"
        onClick={onOpen}
        type="button"
      />
      <CardStatus
        label="联合验收"
        status={waiting ? '待验证' : '已完成'}
        symbol="·"
      />
      <h3>{frontend.report.description}</h3>
      <div className="collab-linked-review-card__sides">
        {[frontend, backend].map((bug) => (
          <div key={bug.id}>
            <span>
              {engineeringTypeLabel(bug.assignment?.engineeringType)}
              {bug.assignment ? ` · ${bug.assignment.engineeringName}` : ''}
            </span>
            <span>{bug.presentation.stageLabel}</span>
          </div>
        ))}
      </div>
      {review.blockedReason ? (
        <p className="collab-bug-card__blocked">{review.blockedReason}</p>
      ) : null}
      <footer className="collab-bug-card__footer">
        <small className="collab-bug-card__type">前端＋后端</small>
        {!review.blockedReason ? (
          <div className="collab-bug-card__actions" aria-busy={pending}>
            {waiting ? (
              <PassConfirmButton
                disabled={pending}
                message="确认前端和后端的待验证缺陷都已通过测试？已完成的缺陷保持原状。"
                onConfirm={onVerifyPass}
              />
            ) : null}
            <button disabled={pending} onClick={onIssue} type="button">
              {waiting ? '还有问题' : '重新打开'}
            </button>
            {!waiting ? (
              <button disabled={pending} onClick={onArchive} type="button">
                归档
              </button>
            ) : null}
          </div>
        ) : null}
      </footer>
    </article>
  );
}

function UpdateCountdown({ eligibleAt }: { eligibleAt: string }) {
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  useEffect(() => {
    const update = () =>
      setRemainingMs(new Date(eligibleAt).getTime() - Date.now());
    update();
    const timer = window.setInterval(update, 1_000);
    return () => window.clearInterval(timer);
  }, [eligibleAt]);
  if (remainingMs === null) return null;
  return formatCountdown(remainingMs);
}

export function UpdateBatchCard({
  batch,
  engineeringType,
  onOpen,
  onRespond,
}: {
  batch: UpdateBatchView;
  engineeringType?: NonNullable<BugView['assignment']>['engineeringType'];
  onOpen: () => void;
  onRespond?: () => void;
}) {
  const visual = batch.presentation.visual;
  const primaryEntry = batch.entries[0]!;
  const scope = engineeringType
    ? `${engineeringTypeLabel(engineeringType)} · ${batch.engineeringName}`
    : batch.engineeringName;
  return (
    <article
      className="collab-bug-card collab-update-batch-card"
      data-stage="UPDATING"
      data-visual-state={visual.state}
    >
      <button
        aria-label={`${primaryEntry.bugTitle}，${scope}，${visual.label}`}
        className="collab-bug-card__open"
        onClick={onOpen}
        type="button"
      />
      <CardStatus
        label="统一更新批次"
        status={visual.label}
        symbol={visual.symbol}
      />
      <h3>{primaryEntry.bugTitle}</h3>
      {batch.entries.length > 1 ? (
        <small className="collab-update-batch-card__more">
          同批另含 {batch.entries.length - 1} 条缺陷
        </small>
      ) : null}
      <footer className="collab-bug-card__footer">
        <small className="collab-bug-card__type">{scope}</small>
        <div className="collab-bug-card__footer-end">
          {onRespond ? (
            <div className="collab-bug-card__actions">
              <button
                onClick={onRespond}
                type="button"
                className="collab-bug-card__respond"
              >
                {visual.state === 'NEEDS_APPROVAL' ? '处理审批' : '回答问题'}
              </button>
            </div>
          ) : null}
        </div>
      </footer>
    </article>
  );
}

function CardStatus({
  label,
  status,
  symbol,
}: {
  label: string;
  status: string;
  symbol: string;
}) {
  return (
    <div className="collab-bug-card__status">
      <span>{label}</span>
      <strong className="collab-bug-card__attention">
        <span aria-hidden="true">{symbol} </span>
        {status}
      </strong>
    </div>
  );
}
