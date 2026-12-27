import type { ReactNode } from 'react';

const icon = (path: ReactNode, fill = false) =>
  function Icon() {
    return (
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {path}
      </svg>
    );
  };

export const PlayIcon = icon(<path d="M5 3.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8A.8.8 0 0 0 5 3.2Z" />, true);
export const PauseIcon = icon(<path d="M5 3h3.4v14H5zM11.6 3H15v14h-3.4z" />, true);
export const RewindIcon = icon(<path d="M4 3h2.4v14H4zM16.5 3.7v12.6a.7.7 0 0 1-1.1.6L7 10.6a.7.7 0 0 1 0-1.2l8.4-6.3a.7.7 0 0 1 1.1.6Z" />, true);
export const UndoIcon = icon(<path d="M7 4 3.5 7.5 7 11M3.5 7.5H12a4.5 4.5 0 0 1 0 9H8" />);
export const RedoIcon = icon(<path d="M13 4l3.5 3.5L13 11M16.5 7.5H8a4.5 4.5 0 0 0 0 9h4" />);
export const SpeakerIcon = icon(<path d="M3 7.5v5h3L10.5 16V4L6 7.5H3ZM13.5 7a4 4 0 0 1 0 6M15.8 4.8a7.2 7.2 0 0 1 0 10.4" />);
export const MutedIcon = icon(<path d="M3 7.5v5h3L10.5 16V4L6 7.5H3ZM13.5 8l4 4M17.5 8l-4 4" />);
export const CloseIcon = icon(<path d="m5 5 10 10M15 5 5 15" />);
export const PlusIcon = icon(<path d="M10 4v12M4 10h12" />);
export const MinusIcon = icon(<path d="M4 10h12" />);
export const ChevronIcon = icon(<path d="m5 8 5 5 5-5" />);
export const MoreIcon = icon(<path d="M4 10h.01M10 10h.01M16 10h.01" strokeWidth="2.6" />);
export const SearchIcon = icon(<path d="M9 15A6 6 0 1 0 9 3a6 6 0 0 0 0 12ZM13.5 13.5 17 17" />);
