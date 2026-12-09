import { useEffect, useRef, useState } from 'react';
import { selectInspectedNodes } from '../state/editor.js';
import { useEditor } from './editorContext.js';
import { DirectionBadge } from './DirectionBadge.jsx';
import { Icon } from './Icon.jsx';
import styles from './NodeInspector.module.scss';

const dangerousDescription =
  'OXCE excludes this node from patrol use. The game can also set this flag near hostile deaths; this viewer shows the stored RMP value.';
const unknownTypeBits = [0x08, 0x10, 0x20, 0x40, 0x80];

export function NodeInspector() {
  const nodes = useEditor(selectInspectedNodes);
  const selection = useEditor((state) => state.selection);
  const open = useEditor((state) => state.inspectorOpen);
  const navigation = useEditor((state) => state.nodeNavigation);
  const selectNode = useEditor((state) => state.selectNode);
  const inspector = useRef(null);
  const lastNavigation = useRef(null);

  useEffect(() => {
    if (open && navigation && lastNavigation.current !== navigation) {
      focusNode(inspector.current, navigation.id);
      lastNavigation.current = navigation;
    }
  }, [open, navigation]);

  return (
    <div
      className={`${styles.drawer} ${open ? styles.open : ''}`}
      inert={!open}
      aria-hidden={!open}
    >
      <aside
        ref={inspector}
        id="node-inspector"
        className={styles.inspector}
        aria-label="Route node inspector"
        tabIndex={0}
      >
        <header className={styles.heading}>
          <span>READ ONLY · ROUTE NODES</span>
          <h2>
            Tile X {selection?.x ?? '—'} · Y {selection?.y ?? '—'} · Z{' '}
            {selection?.z ?? '—'}
          </h2>
          {selection && (
            <p>
              {nodes.length} {nodes.length === 1 ? 'node' : 'nodes'}
            </p>
          )}
        </header>
        {nodes.map((node) => (
          <NodeDetails key={node.id} node={node} onSelectNode={selectNode} />
        ))}
        {!nodes.length && (
          <p className={styles.empty}>
            {selection
              ? 'Empty tile — no route nodes.'
              : 'No tile selected. Select a tile in the viewport to inspect it.'}
          </p>
        )}
      </aside>
    </div>
  );
}

function NodeDetails({ node, onSelectNode }) {
  const [expanded, setExpanded] = useState(true);

  return (
    <section
      className={styles.node}
      aria-label={`Node ${node.id}`}
      data-node-id={node.id}
      tabIndex={-1}
    >
      <details
        className={styles.nodeDetails}
        open={expanded}
        onToggle={(event) => setExpanded(event.currentTarget.open)}
      >
        <summary
          className={styles.nodeSummary}
          role="button"
          aria-expanded={expanded}
          onClick={(event) => {
            event.preventDefault();
            setExpanded((current) => !current);
          }}
          aria-label={`Node ${node.id} details`}
          title="Expand or collapse node details"
        >
          <h3>
            <span className={node.hasSpawn ? styles.spawn : styles.patrol} />
            Node {node.id}
            <span className={styles.collapseIcon} aria-hidden="true">
              <Icon name="chevron" size={14} />
            </span>
          </h3>
        </summary>
        <div className={styles.nodeBody}>
          <dl className={styles.properties}>
            <dt>ID</dt>
            <dd>{node.id}</dd>
            <dt>Spawn Priority</dt>
            <dd>
              {node.spawnPriority} -{' '}
              {getPriorityName(node.spawnPriority, 'None')}
            </dd>
            <dt>Node Rank</dt>
            <dd>
              {node.rank} - {node.rankName}
            </dd>
            <dt>Patrol Priority</dt>
            <dd>
              {node.patrolPriority} -{' '}
              {getPriorityName(node.patrolPriority, 'Very Low')}
            </dd>
            <dt>Base Attack</dt>
            <dd>
              {node.reserved} -{' '}
              {node.baseAttackTarget
                ? 'Target'
                : node.reserved === 0
                  ? 'None'
                  : 'Not a target'}
            </dd>
            <dt>Type</dt>
            <dd>
              <code>{formatHex(node.type)}</code>
              <div className={styles.tagsField}>
                <ul className={styles.tags} aria-label="Type tags">
                  {node.flags.flyingOnly && (
                    <li
                      data-flag="0x01"
                      title="TYPE_FLYING (0x01): requires a flying unit"
                    >
                      Flying units
                    </li>
                  )}
                  {node.flags.smallOnly && (
                    <li
                      data-flag="0x02"
                      title="TYPE_SMALL (0x02): requires a small unit"
                    >
                      Small units
                    </li>
                  )}
                  {node.flags.dangerous && (
                    <li
                      data-flag="0x04"
                      className={styles.dangerous}
                      title={dangerousDescription}
                    >
                      Dangerous
                    </li>
                  )}
                  {unknownTypeBits
                    .filter((bit) => node.flags.unknown & bit)
                    .map((bit) => (
                      <li
                        key={bit}
                        data-flag={formatHex(bit)}
                        className={styles.unknown}
                        title={`Unrecognized Type flag ${formatHex(bit)}`}
                      >
                        Unknown {formatHex(bit)}
                      </li>
                    ))}
                </ul>
                {node.type === 0 && (
                  <span className={styles.noFlags}>Any unit</span>
                )}
              </div>
            </dd>
          </dl>
          <h4>Directed connections</h4>
          <ol className={styles.connections}>
            {node.links.map((link) => (
              <li
                key={link.slot}
                className={link.kind === 'invalid' ? styles.invalid : undefined}
              >
                <span>Slot {link.slot + 1}</span>
                {link.kind === 'node' ? (
                  <button
                    className={styles.connectionButton}
                    aria-label={`Go to node ${link.target}`}
                    onClick={() => onSelectNode(link.target)}
                  >
                    Node {link.target}
                  </button>
                ) : link.kind === 'exit' ? (
                  <DirectionBadge
                    direction={link.direction[0]}
                    label={`${link.direction} exit`}
                  />
                ) : (
                  <span>{formatConnection(link)}</span>
                )}
              </li>
            ))}
          </ol>
        </div>
      </details>
    </section>
  );
}

function formatConnection(link) {
  switch (link.kind) {
    case 'invalid':
      return `Node ${link.target} — invalid target`;
    default:
      return 'Unused';
  }
}

function getPriorityName(value, zeroName) {
  if (value === 0) {
    return zeroName;
  }

  if (value <= 3) {
    return 'Low';
  }

  if (value <= 7) {
    return 'Med';
  }

  return value <= 10 ? 'High' : 'Extended';
}

function formatHex(value) {
  return `0x${value.toString(16).toUpperCase().padStart(2, '0')}`;
}

function focusNode(panel, id) {
  const target = panel?.querySelector(`[data-node-id="${id}"]`);
  if (!target) {
    return;
  }

  target.querySelector('details').open = true;
  target.focus({ preventScroll: true });
  const top =
    target.getBoundingClientRect().top -
    panel.getBoundingClientRect().top +
    panel.scrollTop;
  const bottom = top + target.clientHeight;
  if (top < panel.scrollTop) {
    panel.scrollTop = top;
  } else if (bottom > panel.scrollTop + panel.clientHeight) {
    panel.scrollTop = Math.min(top, bottom - panel.clientHeight);
  }
}
