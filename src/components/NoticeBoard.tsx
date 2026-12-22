import React, { useMemo } from 'react';
import { CurrentUser, Dataset } from '../types';
import { isStaffUser } from './shared';

interface NoticeBoardProps {
  dataset: Dataset;
  currentUser: CurrentUser;
  onOpenPostNotice: () => void;
}

/** Notices posted through the demo get a timestamp id and exist only locally. */
function isLocalOnlyNotice(id: string): boolean {
  return /^ann-\d{10,}$/.test(id);
}

function formatNoticeDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

export const NoticeBoard: React.FC<NoticeBoardProps> = ({
  dataset,
  currentUser,
  onOpenPostNotice
}) => {
  const staff = isStaffUser(currentUser);

  const notices = useMemo(
    () =>
      [...dataset.announcements].sort((a, b) => {
        if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
        return b.date.localeCompare(a.date);
      }),
    [dataset.announcements]
  );

  return (
    <section id="noticesSection" aria-labelledby="noticeBoardHeading">
      <div className="section-toolbar">
        <div>
          <h2 id="noticeBoardHeading" className="section-heading">
            <i className="fas fa-bullhorn" aria-hidden="true"></i> Department Announcements and
            Notices
          </h2>
          <p className="section-summary">
            {notices.length} notice{notices.length === 1 ? '' : 's'}, pinned notices first.
            Notices posted in the staff demo stay in this browser only.
          </p>
        </div>
        {staff && (
          <button type="button" className="btn btn-primary" onClick={onOpenPostNotice}>
            <i className="fas fa-plus" aria-hidden="true"></i> Post notice (this browser only)
          </button>
        )}
      </div>

      <div id="noticesContainer">
        {notices.length === 0 ? (
          <div className="empty-state">
            <p>No notices have been posted yet.</p>
            {staff ? (
              <button type="button" className="btn btn-primary" onClick={onOpenPostNotice}>
                Post the first notice
              </button>
            ) : (
              <p>Check back later, or ask the CIT department office for updates.</p>
            )}
          </div>
        ) : (
          notices.map((ann) => (
            <article key={ann.id} className="notice-card notice-article">
              <div className="notice-meta">
                <span className="notice-meta-item">
                  <i className="fas fa-user" aria-hidden="true"></i> {ann.author}
                </span>
                <span className="notice-category-badge">{ann.category}</span>
                {ann.pinned && (
                  <span className="notice-pinned-badge">
                    <i className="fas fa-thumbtack" aria-hidden="true"></i> Pinned
                  </span>
                )}
                {isLocalOnlyNotice(ann.id) && (
                  <span className="notice-local-badge">Posted in this browser only</span>
                )}
                <span className="notice-meta-item">
                  <i className="fas fa-calendar-alt" aria-hidden="true"></i>{' '}
                  <time dateTime={ann.date}>{formatNoticeDate(ann.date)}</time>
                </span>
              </div>
              <h3 className="card-title">{ann.title}</h3>
              <p className="notice-content">{ann.content}</p>
            </article>
          ))
        )}
      </div>
    </section>
  );
};
