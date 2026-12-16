const base = {
    fill: 'none',
    stroke: 'currentColor',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
    focusable: 'false',
};

export const PlusIcon = ({ size = 22 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth="1.5">
        <path d="M12 5v14M5 12h14" />
    </svg>
);

export const PencilIcon = ({ size = 16 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth="1.7">
        <path d="m14 5 5 5M5 19l4-.8L19 8a2.1 2.1 0 0 0-3-3L6 15l-1 4Z" />
    </svg>
);

export const ArchiveIcon = ({ size = 16 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth="1.7">
        <path d="M4 7h16M6 7v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7M9 4h6l1 3H8l1-3Z" />
        <path d="M10 11h4" />
    </svg>
);

export const LocationIcon = ({ size = 15 }) => (
    <svg width={size} height={size} viewBox="0 0 20 20" {...base} strokeWidth="1.2">
        <path d="M10 18s6-6.2 6-10A6 6 0 1 0 4 8c0 3.8 6 10 6 10Z" />
        <circle cx="10" cy="8" r="2" />
    </svg>
);

export const UsersIcon = ({ size = 15 }) => (
    <svg width={size} height={size} viewBox="0 0 20 20" {...base} strokeWidth="1.2">
        <circle cx="7" cy="7" r="3" />
        <path d="M1.8 17c.3-3 2-4.5 5.2-4.5s4.9 1.5 5.2 4.5M14 5.5a2.5 2.5 0 0 1 0 5M14 13c2.4.1 3.8 1.4 4.2 4" />
    </svg>
);

export const InboxIcon = ({ size = 24 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth="1.6">
        <path d="M4 7.5h16A1.5 1.5 0 0 1 21.5 9v8a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 17V9A1.5 1.5 0 0 1 4 7.5Z" />
        <path d="M3 12h5l1.5 2h5L16 12h5" />
    </svg>
);

export const ResponsesIcon = ({ size = 20 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth="1.5">
        <rect x="3.5" y="4.5" width="17" height="15" rx="4" />
        <path d="M7 12h3l2 2 2-2h3" />
    </svg>
);

export const SortIcon = ({ size = 18 }) => (
    <svg width={size} height={size} viewBox="0 0 20 20" {...base} strokeWidth="1.3">
        <path d="M3 5h14M3 10h10M3 15h6" />
    </svg>
);

export const ChevronsIcon = ({ size = 12 }) => (
    <svg width={size} height={size / 2} viewBox="0 0 14 8" {...base} strokeWidth="1.2">
        <path d="m1 1 6 6 6-6" />
    </svg>
);

export const ChatIcon = ({ size = 24 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
        <path d="M4 4.5h16A2.5 2.5 0 0 1 22.5 7v9a2.5 2.5 0 0 1-2.5 2.5h-7l-5 3v-3H4A2.5 2.5 0 0 1 1.5 16V7A2.5 2.5 0 0 1 4 4.5Z" />
    </svg>
);

export const BackArrowIcon = ({ size = 16 }) => (
    <svg width={size} height={size} viewBox="0 0 16 19" {...base} strokeWidth="1.5">
        <path d="M8 2 1.5 9.5 8 17M2 9.5h13" />
    </svg>
);

export const CalendarIcon = ({ size = 14 }) => (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
        <path d="M3 2v2M13 2v2M2 5h12M3 3h10a1 1 0 0 1 1 1v9H2V4a1 1 0 0 1 1-1Z" stroke="white" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M4.5 7.5h2v2h-2z" fill="white" />
    </svg>
);
