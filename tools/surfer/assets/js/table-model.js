/**
 * Node-table model (Session 4). Pure, no DOM — Node-testable.
 *
 * Builds, filters and sorts the rows behind the accessible/scannable node table.
 * The table is the full dataset (no sampling) — virtualization in table-view.js
 * keeps rendering cheap; this module just shapes and orders the data.
 */

export const TABLE_COLUMNS = [
  { key: 'label', label: 'Account', type: 'text' },
  { key: 'type', label: 'Type', type: 'text' },
  { key: 'degree', label: 'Connections', type: 'number' },
  { key: 'community', label: 'Community', type: 'text' },
  { key: 'followers', label: 'Followers', type: 'number' },
  { key: 'posts', label: 'Posts', type: 'number' },
  { key: 'together', label: 'Times together', type: 'number' },
  { key: 'shared', label: 'Links and reposts shared', type: 'number' },
];

export function buildTableRow(node, communityName, own) {
  const followers = own?.followers ?? (typeof node.followers === 'number' ? node.followers : null);
  const posts = own?.posts ?? (typeof node.count === 'number' ? node.count : null);
  const flagged = !!node.together;
  return {
    id: node.id,
    label: String(node.label ?? node.id ?? ''),
    type: node.type === 'user'
      ? (node.verified ? 'account (verified)' : 'account')
      : node.type === 'location' ? 'place' : String(node.type ?? 'dot'),
    degree: Number.isFinite(node.degree) ? node.degree : 0,
    community: communityName ?? '—',
    followers,
    posts,
    together: flagged ? node.together.sync : null,
    shared: flagged ? node.together.links + node.together.reposts : null,
    flagged,
  };
}

export function buildTableRows(nodes, communityNameFor, own) { // own: account -> { posts, followers }, from the posts in view
  return nodes.map(n => buildTableRow(n, communityNameFor ? communityNameFor(n) : '—', n.type === 'user' ? own?.get(n.label) : undefined));
}

export function filterTableRows(rows, { text = '', flaggedOnly = false } = {}) {
  const q = String(text).trim().toLowerCase();
  if (!q && !flaggedOnly) return rows.slice();
  return rows.filter(r => {
    if (flaggedOnly && !r.flagged) return false;
    if (!q) return true;
    return r.label.toLowerCase().includes(q)
      || r.type.toLowerCase().includes(q)
      || String(r.community).toLowerCase().includes(q);
  });
}

const COLUMN_TYPE = new Map(TABLE_COLUMNS.map(c => [c.key, c.type]));

export function sortTableRows(rows, key, dir = 'desc') {
  const numeric = COLUMN_TYPE.get(key) === 'number';
  const sign = dir === 'asc' ? 1 : -1;
  return rows.slice().sort((a, b) => {
    if (numeric) {
      // Missing numeric values (null followers/posts) sink to the bottom
      // regardless of sort direction.
      const aMiss = !Number.isFinite(a[key]);
      const bMiss = !Number.isFinite(b[key]);
      if (aMiss || bMiss) {
        if (aMiss && bMiss) return a.label.localeCompare(b.label);
        return aMiss ? 1 : -1;
      }
      if (a[key] !== b[key]) return (a[key] - b[key]) * sign;
      return a.label.localeCompare(b.label);
    }
    const av = String(a[key] ?? '').toLowerCase();
    const bv = String(b[key] ?? '').toLowerCase();
    if (av === bv) return a.label.localeCompare(b.label);
    return av < bv ? -sign : sign;
  });
}
