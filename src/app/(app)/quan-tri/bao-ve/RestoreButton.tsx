'use client';

import { useActionState } from 'react';
import { FormMessage } from '@/components/FormMessage';
import { SubmitButton } from '@/components/SubmitButton';
import { restoreDeleted } from './actions';

export function RestoreButton({ id }: { id: number }) {
  const [state, action] = useActionState(restoreDeleted, null);
  return (
    <form action={action} className="space-y-1">
      <input type="hidden" name="id" value={id} />
      {!state?.ok && <SubmitButton className="btn-secondary px-3 py-1.5" pendingText="Đang khôi phục…">Khôi phục</SubmitButton>}
      <FormMessage state={state} />
    </form>
  );
}
