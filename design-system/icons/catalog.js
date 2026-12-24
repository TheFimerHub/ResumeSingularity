const assets = import.meta.glob('../../src/assets/icons/*.{svg,png}', {
  eager: true,
  query: '?url',
  import: 'default',
});

export const productIcons = Object.fromEntries(
  Object.entries(assets).map(([file, url]) => [
    file.split('/').pop().replace(/\.[^.]+$/, ''),
    url,
  ]),
);

export const lightBackgroundIcons = new Set([
  'certificate-upload', 'edit-filled', 'folder-close', 'folder-edit', 'info-hint',
  'partner-upload', 'resume-status-alert',
]);

export const lineIcons = {
  lock: 'M6 10V7a4 4 0 0 1 8 0v3 M5 10h10a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1Z M10 13v1',
  eye: 'M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5Z M12 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  'eye-off': 'M3 3l14 14 M2 10s1.2-2 3.5-3.5 M7.5 5.4A8.8 8.8 0 0 1 10 5c5 0 8 5 8 5s-.9 1.5-2.5 2.8 M12.5 14.6A8.8 8.8 0 0 1 10 15c-5 0-8-5-8-5 M8.7 8.5a2 2 0 0 0 2.8 2.8',
  check: 'm4 10 4 4 8-8',
  close: 'm5 5 10 10M15 5 5 15',
  location: 'M10 18s6-6.2 6-10A6 6 0 1 0 4 8c0 3.8 6 10 6 10Z M12 8a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  users: 'M10 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z M1.8 17c.3-3 2-4.5 5.2-4.5s4.9 1.5 5.2 4.5M14 5.5a2.5 2.5 0 0 1 0 5M14 13c2.4.1 3.8 1.4 4.2 4',
  clock: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Z M10 6v4l2.5 1.5',
  warning: 'M8.7 4.1a1.5 1.5 0 0 1 2.6 0l6 10.4a1.5 1.5 0 0 1-1.3 2.3H4a1.5 1.5 0 0 1-1.3-2.3Z M10 8v3 M10 14h.01',
  info: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Z M10 9v4 M10 6.5h.01',
  draft: 'M6 3h5l4 4v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z M11 3v4h4 M8 10h4 M8 13h4',
  bookmark: 'M6 3h8a1 1 0 0 1 1 1v13l-5-3.5L5 17V4a1 1 0 0 1 1-1Z',
  briefcase: 'M7 6V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V6 M4 6h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z M3 10h14 M10 9.5v2',
  plus: 'M10 4v12 M4 10h12',
  'arrow-right': 'M4 10h12m-5-5 5 5-5 5',
  'view-list': 'M7 5h10M7 10h10M7 15h10M3 5h.01M3 10h.01M3 15h.01',
  'view-grid': 'M3.5 3.5h5v5h-5zM11.5 3.5h5v5h-5zM3.5 11.5h5v5h-5zM11.5 11.5h5v5h-5z',
};

export const newIconNames = Object.keys(lineIcons);
