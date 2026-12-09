import { useMemo, useRef, useState } from 'react';
import { useEditor } from './editorContext.js';
import { Icon } from './Icon.jsx';
import styles from './Editor.module.scss';

export function Catalog() {
  const game = useEditor((state) => state.game);
  const catalog = useEditor((state) => state.fragments);
  const fragments = useMemo(
    () => catalog.filter((fragment) => fragment.category !== 'Uncatalogued'),
    [catalog],
  );
  const activeId = useEditor((state) => state.activeFragmentId);
  const openFragment = useEditor((state) => state.openFragment);
  const status = useEditor((state) => state.catalogStatus);
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(
    () => new Set(['Landscapes', 'Ships', 'Landscapes/Alien base']),
  );
  const [focusedKey, setFocusedKey] = useState('Landscapes');
  const tree = useRef(null);
  const groups = useMemo(() => {
    const result = new Map();
    const filter = query.trim().toLowerCase();
    for (const fragment of fragments) {
      if (
        filter &&
        !`${fragment.name} ${fragment.group} ${fragment.category}`
          .toLowerCase()
          .includes(filter)
      ) {
        continue;
      }

      if (!result.has(fragment.group)) {
        result.set(fragment.group, new Map());
      }

      const categories = result.get(fragment.group);
      if (!categories.has(fragment.category)) {
        categories.set(fragment.category, []);
      }

      categories.get(fragment.category).push(fragment);
    }

    return [...result.entries()];
  }, [fragments, query]);
  const visibleKeys = new Set();
  for (const [group, categories] of groups) {
    visibleKeys.add(group);
    if (!query && !expanded.has(group)) {
      continue;
    }

    for (const [category, items] of categories) {
      const key = `${group}/${category}`;
      visibleKeys.add(key);
      if (query || expanded.has(key)) {
        items.forEach((item) => visibleKeys.add(item.id));
      }
    }
  }

  const tabKey = visibleKeys.has(focusedKey) ? focusedKey : groups[0]?.[0];
  const matchingCount = groups.reduce(
    (count, [, categories]) =>
      count +
      [...categories.values()].reduce((sum, items) => sum + items.length, 0),
    0,
  );

  function toggle(key) {
    setExpanded((previous) => {
      const next = new Set(previous);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }

      return next;
    });
  }

  function handleKey(event) {
    const item = event.target.closest('[role="treeitem"]');
    if (!item) {
      return;
    }

    const rows = [...tree.current.querySelectorAll('[role="treeitem"]')];
    const index = rows.indexOf(item);
    let destination;
    if (event.key === 'ArrowDown') {
      destination = rows[Math.min(rows.length - 1, index + 1)];
    } else if (event.key === 'ArrowUp') {
      destination = rows[Math.max(0, index - 1)];
    } else if (event.key === 'Home') {
      destination = rows[0];
    } else if (event.key === 'End') {
      destination = rows.at(-1);
    } else if (
      event.key === 'ArrowRight' &&
      item.hasAttribute('aria-expanded')
    ) {
      if (item.getAttribute('aria-expanded') === 'false') {
        toggle(item.dataset.key);
      } else {
        destination = rows[index + 1];
      }
    } else if (event.key === 'ArrowLeft') {
      if (item.getAttribute('aria-expanded') === 'true' && !query) {
        toggle(item.dataset.key);
      } else {
        destination = item.parentElement.closest('[role="treeitem"]');
      }
    } else if (event.key === 'Enter' || event.key === ' ') {
      item.click();
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
      destination = [
        ...rows.slice(index + 1),
        ...rows.slice(0, index + 1),
      ].find((row) =>
        row
          .getAttribute('aria-label')
          .toLowerCase()
          .startsWith(event.key.toLowerCase()),
      );
    } else {
      return;
    }

    event.preventDefault();
    destination?.focus();
  }

  function focusItem(event, key) {
    event.stopPropagation();
    setFocusedKey(key);
  }

  function branch(key, label, count, children, root = false) {
    const isExpanded = Boolean(query) || expanded.has(key);

    return (
      <div
        key={key}
        role="treeitem"
        aria-label={label}
        aria-expanded={isExpanded}
        tabIndex={tabKey === key ? 0 : -1}
        data-key={key}
        className={root ? styles.treeRoot : styles.treeBranch}
        onFocus={(event) => focusItem(event, key)}
        onClick={(event) => {
          event.stopPropagation();
          toggle(key);
        }}
      >
        <div className={styles.treeRow}>
          <Icon
            name="chevron"
            size={13}
            className={isExpanded ? styles.expanded : ''}
          />
          <span className={root ? styles.groupLabel : ''}>{label}</span>
          <span className={styles.count}>{count}</span>
        </div>
        {isExpanded && <div role="group">{children}</div>}
      </div>
    );
  }

  return (
    <aside className={styles.sidebar} aria-label="Map catalog">
      <div className={styles.sidebarHeading}>
        <div>
          <span className={styles.eyebrow}>GAME DATA</span>
          <h2>Fragments</h2>
        </div>
        <span className={styles.total}>{fragments.length}</span>
      </div>
      <div className={styles.search}>
        <Icon name="search" size={16} />
        <label className={styles.srOnly} htmlFor="fragment-search">
          Search fragments
        </label>
        <input
          id="fragment-search"
          type="search"
          placeholder="Find a fragment…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          autoComplete="off"
        />
      </div>
      <div className={styles.treeScroll}>
        {status === 'loading' && (
          <p className={styles.treeMessage}>Reading game catalog…</p>
        )}
        <div
          ref={tree}
          role="tree"
          aria-label="Locations and fragments"
          onKeyDown={handleKey}
        >
          {groups.map(([group, categories]) =>
            branch(
              group,
              group,
              [...categories.values()].reduce(
                (sum, items) => sum + items.length,
                0,
              ),
              [...categories].map(([category, items]) =>
                branch(
                  `${group}/${category}`,
                  category,
                  items.length,
                  items.map((fragment) => (
                    <div
                      key={fragment.id}
                      role="treeitem"
                      aria-label={fragment.name}
                      aria-selected={activeId === fragment.id}
                      tabIndex={tabKey === fragment.id ? 0 : -1}
                      className={`${styles.fragment} ${activeId === fragment.id ? styles.selected : ''}`}
                      onFocus={(event) => focusItem(event, fragment.id)}
                      onClick={(event) => {
                        event.stopPropagation();
                        openFragment(fragment.id);
                      }}
                    >
                      <Icon name="tile" size={15} />
                      <span>{fragment.name}</span>
                      {fragment.status !== 'available' && (
                        <span
                          className={styles.unavailable}
                          title={fragment.message}
                          aria-label="Preview unavailable"
                        >
                          !
                        </span>
                      )}
                    </div>
                  )),
                ),
              ),
              true,
            ),
          )}
        </div>
        {query && matchingCount === 0 && (
          <p className={styles.treeMessage}>No fragments match “{query}”.</p>
        )}
      </div>
      <div className={styles.sidebarFoot} title={game?.path}>
        <Icon name="folder" size={16} />
        <span>
          {query
            ? `${matchingCount} matching fragments`
            : 'Original UFO installation'}
          <small>Local files · read only</small>
        </span>
      </div>
    </aside>
  );
}
