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
  check: 'm4 10 4 4 8-8',
  close: 'm5 5 10 10M15 5 5 15',
  clock: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Z M10 6v4l2.5 1.5',
  warning: 'M8.7 4.1a1.5 1.5 0 0 1 2.6 0l6 10.4a1.5 1.5 0 0 1-1.3 2.3H4a1.5 1.5 0 0 1-1.3-2.3Z M10 8v3 M10 14h.01',
  info: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Z M10 9v4 M10 6.5h.01',
  draft: 'M6 3h5l4 4v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z M11 3v4h4 M8 10h4 M8 13h4',
  bookmark: 'M6 3h8a1 1 0 0 1 1 1v13l-5-3.5L5 17V4a1 1 0 0 1 1-1Z',
  briefcase: 'M7 6V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V6 M4 6h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z M3 10h14 M10 9.5v2',
  plus: 'M10 4v12 M4 10h12',
};

export const newIconNames = Object.keys(lineIcons);
