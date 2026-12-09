import { selectInspectedNodes } from '../state/editor.js';
import { useEditor } from './editorContext.js';
import styles from './NodeInspector.module.scss';

export function NodeInspector() {
  const nodes = useEditor(selectInspectedNodes);
  const selection = useEditor((state) => state.selection);
  const open = useEditor((state) => state.inspectorOpen);

  return (
    <div
      className={`${styles.drawer} ${open ? styles.open : ''}`}
      inert={!open}
      aria-hidden={!open}
    >
      <aside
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
          <NodeDetails key={node.id} node={node} />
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

function NodeDetails({ node }) {
  return (
    <section className={styles.node} aria-label={`Node ${node.id}`}>
      <h3>
        <span className={node.hasSpawn ? styles.spawn : styles.patrol} />
        Node {node.id}
      </h3>
      <dl className={styles.properties}>
        <dt>ID</dt>
        <dd>{node.id}</dd>
        <dt>Spawn</dt>
        <dd>{node.hasSpawn ? 'Spawn-capable' : 'Patrol only'}</dd>
        <dt>Spawn priority</dt>
        <dd>{node.spawnPriority}</dd>
        <dt>Rank</dt>
        <dd>
          {node.rankName} ({node.rank})
        </dd>
        <dt>Patrol priority</dt>
        <dd>{node.patrolPriority}</dd>
        <dt>Type flags</dt>
        <dd>
          {node.type} (0x{node.type.toString(16).padStart(2, '0')})
        </dd>
        <dt>Movement</dt>
        <dd>
          {node.flags.flyingOnly ? 'Flying required' : 'Walking or flying'}
        </dd>
        <dt>Unit size</dt>
        <dd>
          {node.flags.smallOnly ? 'Small units only' : 'Small or large units'}
        </dd>
        <dt>Dangerous</dt>
        <dd>{node.flags.dangerous ? 'Yes — excluded from patrol' : 'No'}</dd>
        {node.flags.unknown !== 0 && (
          <>
            <dt>Unknown type bits</dt>
            <dd>0x{node.flags.unknown.toString(16)}</dd>
          </>
        )}
        <dt>Base-attack value</dt>
        <dd>{node.reserved}</dd>
        <dt>Base-attack target</dt>
        <dd>{node.baseAttackTarget ? 'Yes' : 'No'}</dd>
      </dl>
      <h4>Directed connections</h4>
      <ol className={styles.connections}>
        {node.links.map((link) => (
          <li
            key={link.slot}
            className={link.kind === 'invalid' ? styles.invalid : undefined}
          >
            <span>Slot {link.slot + 1}</span>
            <span>{formatConnection(link)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function formatConnection(link) {
  switch (link.kind) {
    case 'node':
      return `Node ${link.target}`;
    case 'exit':
      return `${link.direction} exit`;
    case 'invalid':
      return `Node ${link.target} — invalid target`;
    default:
      return 'Unused';
  }
}
