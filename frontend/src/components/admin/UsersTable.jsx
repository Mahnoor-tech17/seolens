import { useState } from 'react';
import { Button } from '../common/Button.jsx';
import { Spinner } from '../common/States.jsx';
import { formatDate } from '../../lib/format.js';

function UserRow({ user, isSelf, busy, onToggleBlock, onDelete }) {
  const [confirming, setConfirming] = useState(false);

  return (
    <li className="grid gap-x-6 gap-y-3 px-1 py-5 sm:px-3 lg:grid-cols-[1.4fr_5rem_6rem_7rem_auto] lg:items-center">
      <div className="min-w-0">
        <p className="truncate font-medium">
          {user.name}
          {isSelf && <span className="ml-2 text-xs font-normal text-muted">You</span>}
        </p>
        <p className="truncate font-mono text-xs text-muted">{user.email}</p>
      </div>
      <p className="text-sm capitalize">{user.role}</p>
      <p className={`text-sm ${user.isBlocked ? 'font-medium' : 'text-muted'}`}>
        {user.isBlocked ? 'Blocked' : 'Active'}
      </p>
      <p className="text-sm text-muted">{formatDate(user.createdAt)}</p>

      {confirming ? (
        <div className="flex flex-wrap items-center gap-2" role="alertdialog" aria-label={`Delete ${user.name}`}>
          <span className="text-sm">Delete {user.name} and all their data?</span>
          <Button size="sm" disabled={busy} onClick={() => onDelete(user)}>
            {busy ? <Spinner className="h-4 w-4" /> : 'Delete'}
          </Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => setConfirming(false)}>
            Keep
          </Button>
        </div>
      ) : (
        <div className="flex gap-2 lg:justify-end">
          <Button
            size="sm"
            variant="secondary"
            disabled={isSelf || busy}
            onClick={() => onToggleBlock(user)}
            aria-label={`${user.isBlocked ? 'Unblock' : 'Block'} ${user.name}`}
          >
            {busy ? <Spinner className="h-4 w-4" /> : user.isBlocked ? 'Unblock' : 'Block'}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={isSelf || busy}
            onClick={() => setConfirming(true)}
            aria-label={`Delete ${user.name}`}
          >
            Delete
          </Button>
        </div>
      )}
    </li>
  );
}

export default function UsersTable({ users, currentUserId, busyId, onToggleBlock, onDelete }) {
  return (
    <div>
      <div className="hidden grid-cols-[1.4fr_5rem_6rem_7rem_auto] gap-x-6 px-3 pb-2 text-sm text-muted lg:grid">
        <span>User</span>
        <span>Role</span>
        <span>Status</span>
        <span>Joined</span>
        <span className="w-44" />
      </div>
      <ul className="divide-y divide-line border-y border-line">
        {users.map((u) => (
          <UserRow
            key={u.id}
            user={u}
            isSelf={u.id === currentUserId}
            busy={busyId === u.id}
            onToggleBlock={onToggleBlock}
            onDelete={onDelete}
          />
        ))}
      </ul>
    </div>
  );
}