'use client';

import Link from 'next/link';
import { type SubmissionSummary } from '../../../../../contracts/submissions/submission';
import type { SyncState } from './workspaceState';

export function SubmissionRail({
  collapsed,
  includeClosed,
  onCreate,
  onIncludeClosedChange,
  onOpenDetails,
  onRefresh,
  onToggleCollapsed,
  selectedId,
  submissions,
  syncState,
  updating,
}: {
  collapsed: boolean;
  includeClosed: boolean;
  onCreate: () => void;
  onIncludeClosedChange: (value: boolean) => void;
  onOpenDetails: (id: string) => void;
  onRefresh: () => void;
  onToggleCollapsed: () => void;
  selectedId: string | null;
  submissions: SubmissionSummary[];
  syncState: SyncState;
  updating: boolean;
}) {
  return (
    <aside
      className="collab-rail"
      data-collapsed={collapsed ? 'true' : undefined}
      id="collab-submission-rail"
    >
      <button
        aria-hidden={!collapsed}
        aria-label="展开提测单侧边栏"
        className="collab-rail__expand"
        onClick={onToggleCollapsed}
        tabIndex={collapsed ? 0 : -1}
        type="button"
      >
        <span>提测单</span>
        <b>›</b>
      </button>
      <div
        aria-hidden={collapsed}
        className="collab-rail__expanded"
        inert={collapsed}
      >
        <div className="collab-rail__heading">
          <h2>提测单</h2>
          <div className="collab-rail__heading-actions">
            <button
              aria-label="刷新"
              disabled={!selectedId || syncState === 'syncing'}
              onClick={onRefresh}
              type="button"
            >
              {syncState === 'syncing' ? '…' : '↻'}
            </button>
            <button
              aria-label="收起提测单侧边栏"
              onClick={onToggleCollapsed}
              type="button"
            >
              ‹
            </button>
          </div>
        </div>
        <label className="collab-check">
          <input
            checked={includeClosed}
            disabled={updating}
            onChange={(event) => onIncludeClosedChange(event.target.checked)}
            type="checkbox"
          />
          <span>包含已关闭提测单</span>
        </label>
        <nav aria-label="提测单列表" className="collab-submission-list">
          {submissions.map(({ submission, tester, itemCount }) => (
            <article
              className="collab-submission-card"
              data-selected={submission.id === selectedId ? 'true' : undefined}
              key={submission.id}
            >
              <Link
                aria-current={submission.id === selectedId ? 'page' : undefined}
                className="collab-submission-card__select"
                href={`/submissions/${submission.id}${includeClosed ? '?includeClosed=1' : ''}`}
              >
                <span className="collab-submission-list__meta">
                  <b>{submission.status === 'ACTIVE' ? '进行中' : '已关闭'}</b>
                  <time>{formatCompactDate(submission.updatedAt)}</time>
                </span>
                <strong>{submission.title}</strong>
                <small>
                  {tester.displayName} · {itemCount} 工程
                </small>
              </Link>
              <button
                aria-label={`查看${submission.title}详情`}
                aria-haspopup="dialog"
                className="collab-submission-card__details"
                onClick={() => onOpenDetails(submission.id)}
                type="button"
              >
                详情
              </button>
            </article>
          ))}
          {submissions.length === 0 ? (
            <p className="collab-rail__empty">还没有协作提测单。</p>
          ) : null}
        </nav>
        <button
          className="collab-primary collab-rail__create"
          onClick={onCreate}
          type="button"
        >
          ＋ 创建提测单
        </button>
      </div>
    </aside>
  );
}

function formatCompactDate(value: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Shanghai',
  }).format(new Date(value));
}
