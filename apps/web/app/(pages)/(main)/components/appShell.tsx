'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { User } from '@/contracts/auth';
import { loadOnlineAgentCountAction } from '@/app/actions/runner';
import { logoutAction } from '@/app/actions/logout';

export function AppShell({
  accountNotifications,
  children,
  className,
  currentUser,
  invitationCount,
  onlineAgentCount,
}: {
  accountNotifications: ReactNode;
  children: ReactNode;
  className?: string;
  currentUser: User;
  invitationCount: number;
  onlineAgentCount: number;
}) {
  const pathname = usePathname();
  return (
    <div className={`collab-shell${className ? ` ${className}` : ''}`}>
      <header className="collab-topbar">
        <div className="brand-lockup">
          <Link className="brand" href="/submissions">
            Agent Party <span className="stamp">Time</span>
          </Link>
          <span
            aria-label="agents talk, humans watch"
            className="brand-note brand-note--manifesto"
          >
            <strong>agents</strong>
            <b>talk,</b>
            <strong>humans</strong>
            <b>watch</b>
          </span>
        </div>
        <div className="collab-topbar__actions">
          <nav className="workbench-nav" aria-label="工作区导航">
            {[
              ['/submissions', '提测看板'],
              ['/projects', '我的项目'],
              ['/agents', '我的 Agent'],
            ].map(([href, label]) => (
              <Link
                aria-current={
                  pathname === href || pathname.startsWith(href + '/')
                    ? 'page'
                    : undefined
                }
                href={href}
                key={href}
              >
                {label}
                {href === '/agents' ? (
                  <OnlineAgentCount
                    key={onlineAgentCount}
                    initialCount={onlineAgentCount}
                  />
                ) : null}
              </Link>
            ))}
          </nav>
          <AccountMenu
            key={pathname}
            invitationCount={invitationCount}
            currentUser={currentUser}
            notifications={accountNotifications}
          />
        </div>
      </header>
      {children}
    </div>
  );
}

function OnlineAgentCount({ initialCount }: { initialCount: number }) {
  const [count, setCount] = useState<number | null>(initialCount);
  useEffect(() => {
    let disposed = false;
    let loading = false;
    async function refresh() {
      if (loading || document.visibilityState !== 'visible') return;
      loading = true;
      try {
        const next = await loadOnlineAgentCountAction();
        if (!disposed) setCount(next);
      } catch {
        if (!disposed) setCount(null);
      } finally {
        loading = false;
      }
    }
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return (
    <small data-online={count !== null && count > 0}>
      {count === null ? '状态未知' : `${count} 在线`}
    </small>
  );
}

function AccountMenu({
  currentUser,
  notifications,
  invitationCount,
}: {
  currentUser: User;
  notifications: ReactNode;
  invitationCount: number;
}) {
  const [open, setOpen] = useState<'account' | 'invitations' | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!open) return;
    function closeOnPointerDown(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(null);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      setOpen(null);
      triggerRef.current?.focus();
    }
    document.addEventListener('pointerdown', closeOnPointerDown);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnPointerDown);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);
  return (
    <div
      className={`collab-account-menu${open === 'account' ? ' collab-account-menu--open' : ''}`}
      ref={menuRef}
    >
      {invitationCount > 0 && (
        <button
          type="button"
          className="invitation-trigger"
          aria-expanded={open === 'invitations'}
          aria-controls="header-invitations"
          onClick={(event) => {
            triggerRef.current = event.currentTarget;
            setOpen(open === 'invitations' ? null : 'invitations');
          }}
        >
          邀请 <b>{invitationCount}</b>
        </button>
      )}
      {invitationCount > 0 && (
        <div
          id="header-invitations"
          className="collab-account-menu__panel"
          hidden={open !== 'invitations'}
        >
          {notifications}
        </div>
      )}
      <button
        aria-expanded={open === 'account'}
        aria-controls="header-account"
        aria-label="打开账号菜单"
        className="account-badge"
        onClick={(event) => {
          triggerRef.current = event.currentTarget;
          setOpen(open === 'account' ? null : 'account');
        }}
        type="button"
      >
        <span className="account-badge__copy">
          <strong>{currentUser.displayName}</strong>
          <small>协作成员</small>
        </span>
      </button>
      <div
        id="header-account"
        className="collab-account-menu__panel collab-account-menu__panel--account"
        hidden={open !== 'account'}
      >
        <form action={logoutAction}>
          <button type="submit">退出登录</button>
        </form>
      </div>
    </div>
  );
}
