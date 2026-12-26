import React, { useState } from 'react';
import { authApi } from '../../api/auth';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ConfirmDialog } from './ConfirmDialog';

interface DeleteAccountDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DeleteAccountDialog: React.FC<DeleteAccountDialogProps> = ({ isOpen, onClose }) => {
  const { logout } = useAuth();
  const { showSuccess, showError } = useToast();
  const [isDeleting, setIsDeleting] = useState(false);

  const handleConfirm = async () => {
    setIsDeleting(true);
    try {
      await authApi.deleteAccount();
      onClose();
      showSuccess('Account deleted', 'Your account and all data have been removed.');
      logout();
    } catch (err) {
      showError(
        'Could not delete account',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <ConfirmDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleConfirm}
      title="Delete Account"
      message="This permanently deletes your account, job applications, interviews, and uploaded resumes. This action cannot be undone."
      confirmText="Delete account"
      isDestructive
      isLoading={isDeleting}
    />
  );
};
