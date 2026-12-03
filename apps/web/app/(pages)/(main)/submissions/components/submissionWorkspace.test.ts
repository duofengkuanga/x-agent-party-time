import { describe, expect, test } from 'bun:test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSubmissionWorkflow } from '@/server/runtime/createSubmissionWorkflow';
import { testDatabases } from '@/testing/database';
import {
  createSubmission,
  item,
  submissionFixture,
} from '../../../../../server/submissions/submissionFixture';
import { SubmissionDetails } from './submissionDetails';
import { SubmissionOverview } from './submissionOverview';
import { changeDetailEdit, changedDetailFields } from './submissionDetailDraft';

const sourcePath = join(import.meta.dir, 'submissionDetails.tsx');
const setup = submissionFixture(testDatabases());

describe('提测信息编辑', () => {
  test('零缺陷负责人通过输入框和统一保存按钮修改目标分支', async () => {
    const source = await readFile(sourcePath, 'utf8');

    expect(source).toContain("item.availableActions.includes('EDIT_TARGET_BRANCH')");
    expect(source).toContain('className="collab-table-input"');
    expect(source).toContain('targetBranches,');
    expect(source).toContain('保存提测信息');
    expect(source).not.toContain('onBlur=');
  });
});

test('关闭按钮遵循服务端可用操作，并在提交过程中禁用', async () => {
  const f = await setup();
  const submission = createSubmission(f, [
    item(f, 'front', 'developerA', 'frontA', 'main'),
    item(f, 'back', 'developerB', 'backB', 'main'),
  ]);
  const snapshot = createSubmissionWorkflow(f.database).workspace.getWorkspace(
    f.users.tester.id,
    submission.id,
  );
  const noop = () => {};
  expect(snapshot.bugs).toHaveLength(0);
  expect(snapshot.submission.availableActions).toContain('CLOSE');
  for (const { allowed, updating } of [
    { allowed: true, updating: false },
    { allowed: true, updating: true },
    { allowed: false, updating: false },
  ]) {
    snapshot.submission.availableActions = allowed ? ['CLOSE'] : [];
    const html = renderToStaticMarkup(
      createElement(SubmissionDetails, {
        feedback: null,
        onDismiss: noop,
        onCloseSubmission: noop,
        onResolveCleanupInteraction: noop,
        onRetryCleanup: noop,
        updateDetails: noop,
        snapshot,
        updating,
      }),
    );
    const button = html.match(/<button([^>]*)>关闭提测单<\/button>/u);
    expect(button).not.toBeNull();
    expect(button![1]!.includes('disabled')).toBe(!allowed || updating);
    if (!allowed) expect(html).toContain('修复与更新结束后可关闭');
  }
});

test('提测摘要显示真实的工程分支和同步状态，断线时提供手动同步', async () => {
  const f = await setup();
  const submission = createSubmission(f, [
    item(f, 'front', 'developerA', 'frontA', 'release/test'),
  ]);
  const { submission: view } = createSubmissionWorkflow(
    f.database,
  ).workspace.getWorkspace(f.users.tester.id, submission.id);
  for (const syncState of ['connected', 'syncing', 'reconnecting'] as const) {
    const html = renderToStaticMarkup(
      createElement(SubmissionOverview, {
        view,
        syncState,
        createBugButton: null,
        onDetails: () => {},
        onRefresh: () => {},
      }),
    );
    expect(html).toContain(view.submission.title);
    expect(html).toContain(view.projectName);
    expect(html).toContain('release/test');
    expect(html).toContain('详情与工程配置');
    expect(html.includes('手动同步')).toBe(syncState === 'reconnecting');
  }
});

test('提测草稿保留未提交字段，独立刷新可合并，同字段变化或权限收回须先处理', async () => {
  const f = await setup();
  const submission = createSubmission(f, [
    item(f, 'front', 'developerA', 'frontA', 'main'),
  ]);
  const { submission: view } = createSubmissionWorkflow(
    f.database,
  ).workspace.getWorkspace(f.users.developerA.id, submission.id);
  const branch = view.items[0]!;
  const edits = changeDetailEdit({}, branch.id, branch.targetBranch, 'my-branch');
  view.submission.version++;
  view.submission.title = '另一位成员更新的标题';
  expect(changedDetailFields(view, edits)).toMatchObject([
    { value: 'my-branch', conflict: false },
  ]);
  branch.targetBranch = 'their-branch';
  expect(changedDetailFields(view, edits)).toMatchObject([
    { current: 'their-branch', value: 'my-branch', conflict: true },
  ]);
  branch.targetBranch = 'main';
  branch.availableActions = [];
  expect(changedDetailFields(view, edits)).toMatchObject([
    { editable: false, value: 'my-branch', conflict: true },
  ]);
  const accepted = changeDetailEdit(
    edits,
    branch.id,
    branch.targetBranch,
    branch.targetBranch,
  );
  expect(changedDetailFields(view, accepted)).toEqual([]);
});
