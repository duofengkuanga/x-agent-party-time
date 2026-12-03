import type { SubmissionWorkspaceSnapshot } from '@/contracts/submissions/workspace';

export type DetailEdits = Record<string, { original: string; value: string }>;

export function changeDetailEdit(
  edits: DetailEdits,
  key: string,
  current: string,
  value: string,
): DetailEdits {
  const next = { ...edits };
  if (value === current) delete next[key];
  else {
    const previous = edits[key];
    next[key] = {
      original: previous && previous.value !== current ? previous.original : current,
      value,
    };
  }
  return next;
}

export function changedDetailFields(
  view: SubmissionWorkspaceSnapshot['submission'],
  edits: DetailEdits,
) {
  const editable = view.availableActions.includes('EDIT_DETAILS');
  const fields = [
    { key: 'title', label: '提测标题', current: view.submission.title, editable },
    {
      key: 'description',
      label: '需求说明',
      current: view.submission.requirementDescription,
      editable,
    },
    ...view.items.map((item) => ({
      key: item.id,
      label: `${item.engineering.name}目标分支`,
      current: item.targetBranch,
      editable: item.availableActions.includes('EDIT_TARGET_BRANCH'),
    })),
  ];
  return fields.flatMap((field) => {
    const edit = edits[field.key];
    if (!edit || edit.value === field.current) return [];
    return [
      {
        ...field,
        value: edit.value,
        conflict: !field.editable || edit.original !== field.current,
      },
    ];
  });
}
