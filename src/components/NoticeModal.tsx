import React, { useEffect, useRef, useState } from 'react';
import { CurrentUser } from '../types';
import { ModalShell } from './shared';

interface NoticeModalProps {
  isOpen: boolean;
  currentUser: CurrentUser;
  onClose: () => void;
  onAddNotice: (title: string, content: string, category: string, author: string) => void;
}

interface NoticeErrors {
  title?: string;
  content?: string;
}

export const NoticeModal: React.FC<NoticeModalProps> = ({
  isOpen,
  currentUser,
  onClose,
  onAddNotice
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Important');
  const [content, setContent] = useState('');
  const [errors, setErrors] = useState<NoticeErrors>({});
  const titleRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isOpen) setErrors({});
  }, [isOpen]);

  if (!isOpen) return null;

  const author = currentUser ? currentUser.name : 'HOD CIT';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: NoticeErrors = {};
    if (!title.trim()) nextErrors.title = 'Enter a short notice title.';
    else if (title.trim().length < 5) nextErrors.title = 'Title is too short. Use at least 5 characters.';
    if (!content.trim()) nextErrors.content = 'Enter the notice message.';
    else if (content.trim().length < 10)
      nextErrors.content = 'Message is too short. Use at least 10 characters.';
    setErrors(nextErrors);
    if (nextErrors.title) {
      titleRef.current?.focus();
      return;
    }
    if (nextErrors.content) {
      contentRef.current?.focus();
      return;
    }

    onAddNotice(title.trim(), content.trim(), category, author);
    setTitle('');
    setContent('');
    setCategory('Important');
    setErrors({});
    onClose();
  };

  return (
    <ModalShell isOpen={isOpen} onClose={onClose} labelledBy="notice-modal-title">
      <div className="modal-header">
        <h2 id="notice-modal-title">
          <i className="fas fa-bullhorn" aria-hidden="true"></i> Post Department Announcement
        </h2>
        <button
          type="button"
          className="close-btn"
          aria-label="Close notice form"
          onClick={onClose}
        >
          &times;
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label htmlFor="notice-title">Announcement title</label>
          <input
            ref={titleRef}
            id="notice-title"
            type="text"
            className="form-input"
            placeholder="For example Lab maintenance notice"
            value={title}
            data-autofocus
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? 'notice-title-error' : undefined}
            onChange={(e) => {
              setTitle(e.target.value);
              setErrors((prev) => ({ ...prev, title: undefined }));
            }}
          />
          {errors.title && (
            <p id="notice-title-error" className="field-error" role="alert">
              {errors.title}
            </p>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="notice-category">Category</label>
          <select
            id="notice-category"
            className="form-select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="Important">Important</option>
            <option value="Schedule Notice">Schedule Notice</option>
            <option value="Lab Notice">Lab Notice</option>
            <option value="General">General</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="notice-content">Message</label>
          <textarea
            ref={contentRef}
            id="notice-content"
            className="form-input notice-textarea"
            placeholder="Write the announcement text..."
            value={content}
            aria-invalid={errors.content ? true : undefined}
            aria-describedby={errors.content ? 'notice-content-error' : undefined}
            onChange={(e) => {
              setContent(e.target.value);
              setErrors((prev) => ({ ...prev, content: undefined }));
            }}
          ></textarea>
          {errors.content && (
            <p id="notice-content-error" className="field-error" role="alert">
              {errors.content}
            </p>
          )}
        </div>

        <p className="gateway-note gateway-note-warning">
          Posted as {author}. This notice is saved only in this browser. It is not shared with
          students or other devices until a server exists.
        </p>

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            <i className="fas fa-paper-plane" aria-hidden="true"></i> Post notice in this browser
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
