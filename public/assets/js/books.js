// The FLT catalog: translation order, status, and which chapters are open for review.
// To open a new book or chapter: add its data file in /assets/data and update `open` here.
// `books` is the New Testament translation order; `ot` lists the Old Testament books that are open.
window.FLT_CATALOG = {
  totalChapters: 260,
  otTotalChapters: 929,
  // Old Testament books open for review, in Bible order (translated from the Hebrew of the Westminster Leningrad Codex)
  ot: [
    { id: 'ruth',  title: 'Ruth',  ch: 4, version: 'v0.5', open: [1,2,3,4], label: 'Open for review', testament: 'OT' },
    { id: 'jonah', title: 'Jonah', ch: 4, version: 'v0.5', open: [1,2,3,4], label: 'Open for review', testament: 'OT' }
  ],
  books: [
    { n: 1,  id: 'philippians',     title: 'Philippians',     ch: 4,  version: 'v0.5', open: [1,2,3,4], label: 'Open for review', note: 'Made with our earlier process' },
    { n: 2,  id: 'colossians',      title: 'Colossians',      ch: 4,  version: 'v0.5', open: [1,2,3,4], label: 'Open for review' },
    { n: 3,  id: 'philemon',        title: 'Philemon',        ch: 1,  version: 'v0.5', open: [1],       label: 'Open for review' },
    { n: 4,  id: 'ephesians',       title: 'Ephesians',       ch: 6,  version: 'v0.5', open: [1,2,3,4,5,6], label: 'Open for review' },
    { n: 5,  id: 'galatians',       title: 'Galatians',       ch: 6,  version: 'v0.5', open: [1,2,3,4,5,6], label: 'Open for review' },
    { n: 6,  id: '1thessalonians',  title: '1 Thessalonians', ch: 5,  version: 'v0.5', open: [1,2,3,4,5], label: 'Open for review' },
    { n: 7,  id: '2thessalonians',  title: '2 Thessalonians', ch: 3,  version: 'v0.5', open: [1,2,3],     label: 'Open for review' },
    { n: 8,  id: 'titus',           title: 'Titus',           ch: 3,  version: 'v0.5', open: [1,2,3],     label: 'Open for review' },
    { n: 9,  id: '1timothy',        title: '1 Timothy',       ch: 6,  version: 'v0.5', open: [1,2,3,4,5,6], label: 'Open for review' },
    { n: 10, id: '2timothy',        title: '2 Timothy',       ch: 4,  version: 'v0.5', open: [1,2,3,4],   label: 'Open for review' },
    { n: 11, title: '1 Corinthians',   ch: 16 },
    { n: 12, title: '2 Corinthians',   ch: 13 },
    { n: 13, title: 'Romans',          ch: 16 },
    { n: 14, title: 'James',           ch: 5 },
    { n: 15, title: '1 Peter',         ch: 5 },
    { n: 16, title: '2 Peter',         ch: 3 },
    { n: 17, title: 'Jude',            ch: 1 },
    { n: 18, title: '1 John',          ch: 5 },
    { n: 19, title: '2 John',          ch: 1 },
    { n: 20, title: '3 John',          ch: 1 },
    { n: 21, title: 'Hebrews',         ch: 13 },
    { n: 22, title: 'John',            ch: 21 },
    { n: 23, title: 'Mark',            ch: 16 },
    { n: 24, title: 'Matthew',         ch: 28 },
    { n: 25, title: 'Luke',            ch: 24 },
    { n: 26, title: 'Acts',            ch: 28 },
    { n: 27, title: 'Revelation',      ch: 22 }
  ]
};
