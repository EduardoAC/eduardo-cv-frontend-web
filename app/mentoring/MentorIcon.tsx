import styles from './MentorProfile.module.scss';

const paths = {
  code: 'm8 6-6 6 6 6m8-12 6 6-6 6m-3-14-2 16',
  trend: 'm3 17 6-6 4 4 7-8m-5 0h5v5',
  conversation: 'M4 4h12v9H8l-4 3V4Zm7 12v2h5l4 3V9h-2',
  people: 'M15 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2m18 0v-2a4 4 0 0 0-3-4m-6-7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm4-3a3 3 0 0 1 0 6',
  sessions: 'M5 4h14v13H9l-4 3V4Zm4 5h6m-6 4h4',
  star: 'm12 3 2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.8-5.4 2.8 1-6-4.4-4.3 6.1-.9L12 3Z',
  calendar: 'M4 6h16v14H4zM8 3v6m8-6v6M4 11h16m-12 5h3',
  trophy: 'M7 4h10v5a5 5 0 0 1-10 0V4Zm0 2H4v1a3 3 0 0 0 3 3m10-4h3v1a3 3 0 0 1-3 3m-5 4v4m-4 3h8',
  award: 'M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm-1 3 2 7-4-2-4 2 2-7',
};

export function MentorIcon({ name }: { name: keyof typeof paths }) {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={paths[name]} />
    </svg>
  );
}
