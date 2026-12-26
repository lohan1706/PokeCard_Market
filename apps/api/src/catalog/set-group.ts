export type SetRecord = {
  code: string;
  name: string;
  language: string;
};

export type GroupedSet = {
  code: string;
  name: string;
  languages: string[];
  names: string[];
  labels: Record<string, string>;
  codes: string[];
};

const LANGUAGE_PREFIX = /^(en|it|ja|zh)-/i;
const LANGUAGE_ORDER = ['en', 'fr', 'it', 'ja', 'zh'];
const KEY_ALIASES: Record<string, string> = {
  SV2a: 'sv03.5',
};

export function canonicalSetKey(code: string): string {
  const stripped = code.replace(LANGUAGE_PREFIX, '');
  return KEY_ALIASES[stripped] ?? stripped;
}

function preferredName(sets: SetRecord[]): string {
  const ranked = [...sets].sort((left, right) => {
    const leftRank = LANGUAGE_ORDER.indexOf(left.language);
    const rightRank = LANGUAGE_ORDER.indexOf(right.language);
    return (leftRank === -1 ? 99 : leftRank) - (rightRank === -1 ? 99 : rightRank);
  });
  return ranked[0]?.name ?? sets[0]?.name ?? '';
}

class UnionFind {
  private readonly parent = new Map<string, string>();

  add(key: string) {
    if (!this.parent.has(key)) {
      this.parent.set(key, key);
    }
  }

  find(key: string): string {
    const parent = this.parent.get(key) ?? key;
    if (parent !== key) {
      const root = this.find(parent);
      this.parent.set(key, root);
      return root;
    }
    return key;
  }

  union(left: string, right: string) {
    const leftRoot = this.find(left);
    const rightRoot = this.find(right);
    if (leftRoot !== rightRoot) {
      this.parent.set(rightRoot, leftRoot);
    }
  }
}

export function groupSets(sets: SetRecord[]): GroupedSet[] {
  const union = new UnionFind();
  for (const set of sets) {
    union.add(canonicalSetKey(set.code));
  }

  const byName = new Map<string, SetRecord[]>();
  for (const set of sets) {
    const name = set.name.trim().toLowerCase();
    const list = byName.get(name) ?? [];
    list.push(set);
    byName.set(name, list);
  }
  for (const named of byName.values()) {
    const languages = named.map((set) => set.language);
    if (new Set(languages).size !== languages.length) {
      continue;
    }
    const [first, ...rest] = named;
    if (!first) {
      continue;
    }
    for (const set of rest) {
      union.union(canonicalSetKey(first.code), canonicalSetKey(set.code));
    }
  }

  const grouped = new Map<string, SetRecord[]>();
  for (const set of sets) {
    const root = union.find(canonicalSetKey(set.code));
    const list = grouped.get(root) ?? [];
    list.push(set);
    grouped.set(root, list);
  }

  return [...grouped.entries()]
    .map(([, members]) => ({
      code: stableGroupCode(members),
      name: preferredName(members),
      languages: [...new Set(members.map((set) => set.language))].sort(),
      names: [...new Set(members.map((set) => set.name))],
      labels: Object.fromEntries(members.map((set) => [set.language, set.name])),
      codes: members.map((set) => set.code),
    }))
    .sort((left, right) => left.name.localeCompare(right.name, 'fr'));
}

const CLASSIC_COMPANIONS: Record<string, string> = {
  '30th': '30th-c',
  cel25: 'cel25cc',
};

export function withClassicCollection(sets: SetRecord[], codes: string[]): string[] {
  const keys = new Set(codes.map((code) => canonicalSetKey(code)));
  const extra = sets
    .filter((set) => {
      const key = canonicalSetKey(set.code);
      return Object.entries(CLASSIC_COMPANIONS).some(
        ([main, classic]) => keys.has(main) && !keys.has(classic) && key === classic,
      );
    })
    .map((set) => set.code);
  return [...new Set([...codes, ...extra])];
}

export function resolveSetCodes(sets: SetRecord[], requested: string): string[] {
  const trimmed = requested.trim();
  const key = canonicalSetKey(trimmed);
  const needle = trimmed.toLowerCase();
  const group = groupSets(sets).find(
    (item) =>
      item.code === key ||
      item.code === trimmed ||
      item.codes.includes(trimmed) ||
      item.codes.some((code) => canonicalSetKey(code) === key) ||
      item.names.some((name) => name.toLowerCase() === needle),
  );
  return group?.codes ?? [];
}

function stableGroupCode(members: SetRecord[]): string {
  const keys = [...new Set(members.map((member) => canonicalSetKey(member.code)))].sort();
  const rawCodes = new Set(members.map((member) => member.code));
  return keys.find((key) => rawCodes.has(key)) ?? keys[0] ?? members[0]?.code ?? '';
}
