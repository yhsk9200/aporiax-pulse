import { Panel } from "./Panel";
import { TOPOLOGY_NODES, TOPOLOGY_EDGES, type TopologyNode, type VerifiedBy } from "@/lib/topology";
import type { AlertSummary, ArgoApp, ClusterMetrics, DataResult, Health } from "@/lib/types";

const HEALTH_FILL: Record<Health, string> = {
  Healthy: "fill-emerald-500",
  Progressing: "fill-amber-500",
  Degraded: "fill-red-500",
  Suspended: "fill-neutral-400",
  Missing: "fill-red-500",
  Unknown: "fill-neutral-400",
};

const BOX_W = 172;
const BOX_H = 54;
const COL_X = [98, 322, 566, 842, 1070];
const TOP_Y = 54;
const ROW_STEP = 92;
const VIEWBOX_W = 1168;
const VIEWBOX_H = 660;

function pos(node: TopologyNode) {
  return { x: COL_X[node.col], y: TOP_Y + node.row * ROW_STEP };
}

function edgeGeometry(
  from: TopologyNode,
  to: TopologyNode,
  labelT = 0.5,
): { path: string; labelX: number; labelY: number; labelAnchor: "middle" | "start" } {
  const a = pos(from);
  const b = pos(to);
  if (from.col === to.col) {
    const goingDown = b.y > a.y;
    const startY = goingDown ? a.y + BOX_H / 2 : a.y - BOX_H / 2;
    const endY = goingDown ? b.y - BOX_H / 2 : b.y + BOX_H / 2;
    return {
      path: `M ${a.x} ${startY} L ${b.x} ${endY}`,
      labelX: a.x + 10,
      labelY: (startY + endY) / 2 + 4,
      labelAnchor: "start",
    };
  }
  const startX = a.x + BOX_W / 2;
  const endX = b.x - BOX_W / 2;
  return {
    path: `M ${startX} ${a.y} L ${endX} ${b.y}`,
    labelX: startX + (endX - startX) * labelT,
    labelY: a.y + (b.y - a.y) * labelT - 6,
    labelAnchor: "middle",
  };
}

export function TopologyGraph({
  apps,
  metrics,
  alerts,
}: {
  apps: DataResult<ArgoApp[]>;
  metrics: DataResult<ClusterMetrics>;
  alerts: DataResult<AlertSummary>;
}) {
  const healthByApp = new Map<string, Health>();
  if (apps.ok) {
    for (const app of apps.data) healthByApp.set(app.name, app.health);
  }

  // Live status for edges pulse exercised while rendering this very page —
  // no extra requests, just the outcome of the fetches the panels already use.
  const verifiedOk: Record<VerifiedBy, boolean> = {
    prometheus: metrics.ok,
    "k8s-api": apps.ok,
    alertmanager: alerts.ok,
  };

  const nodeById = new Map(TOPOLOGY_NODES.map((n) => [n.id, n]));

  // Draw declared edges first so pulse's live-verified edges render cleanly on top.
  const orderedEdges = [
    ...TOPOLOGY_EDGES.filter((e) => !e.verifiedBy),
    ...TOPOLOGY_EDGES.filter((e) => e.verifiedBy),
  ];

  const resolvedEdges = orderedEdges.flatMap((edge) => {
    const from = nodeById.get(edge.from);
    const to = nodeById.get(edge.to);
    if (!from || !to) return [];
    const geom = edgeGeometry(from, to, edge.labelT);
    const verified = edge.verifiedBy ? verifiedOk[edge.verifiedBy] : undefined;
    return [{ edge, geom, verified }];
  });

  return (
    <Panel title="Topology">
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${VIEWBOX_W} ${VIEWBOX_H}`}
          className="w-full min-w-[920px]"
          role="img"
          aria-label="Platform service topology"
        >
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 0 L 10 5 L 0 10 z" className="fill-neutral-400 dark:fill-neutral-600" />
            </marker>
            <marker id="arrow-ok" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 0 L 10 5 L 0 10 z" className="fill-emerald-500" />
            </marker>
            <marker id="arrow-fail" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 0 L 10 5 L 0 10 z" className="fill-red-500" />
            </marker>
          </defs>

          {resolvedEdges.map(({ edge, geom, verified }) => {
            const stroke =
              verified === undefined
                ? "stroke-neutral-300 dark:stroke-neutral-700"
                : verified
                  ? "stroke-emerald-500/80"
                  : "stroke-red-500/80";
            const marker = verified === undefined ? "arrow" : verified ? "arrow-ok" : "arrow-fail";
            return (
              <path
                key={`${edge.from}-${edge.to}-path`}
                d={geom.path}
                fill="none"
                className={stroke}
                strokeWidth={verified === undefined ? 1.5 : 2}
                markerEnd={`url(#${marker})`}
              />
            );
          })}

          {resolvedEdges.map(({ edge, geom }) => (
            <text
              key={`${edge.from}-${edge.to}-label`}
              x={geom.labelX}
              y={geom.labelY}
              textAnchor={geom.labelAnchor}
              paintOrder="stroke"
              strokeWidth={3}
              strokeLinejoin="round"
              className="fill-neutral-400 stroke-white text-[11px] dark:fill-neutral-500 dark:stroke-neutral-950"
            >
              {edge.kind}
            </text>
          ))}

          {TOPOLOGY_NODES.map((node) => {
            const { x, y } = pos(node);
            const health = node.argoApp ? healthByApp.get(node.argoApp) : undefined;
            const isExternal = node.kind === "external";
            const isSelf = node.kind === "self";
            const hasSubtitle = Boolean(node.subtitle);
            const textX = node.argoApp ? x + 9 : x;
            const labelY = hasSubtitle ? y - 3 : y + 5;
            const titleText = [
              node.label,
              node.href ?? node.subtitle,
              node.argoApp ? `ArgoCD: ${node.argoApp}` : undefined,
            ]
              .filter(Boolean)
              .join(" — ");

            const body = (
              <g>
                <title>{titleText}</title>
                <rect
                  x={x - BOX_W / 2}
                  y={y - BOX_H / 2}
                  width={BOX_W}
                  height={BOX_H}
                  rx={8}
                  className={
                    isSelf
                      ? "fill-white stroke-neutral-900 dark:fill-neutral-950 dark:stroke-neutral-100"
                      : node.href
                        ? "fill-white stroke-neutral-200 transition-colors group-hover:stroke-neutral-400 dark:fill-neutral-950 dark:stroke-neutral-800 dark:group-hover:stroke-neutral-600"
                        : "fill-white stroke-neutral-200 dark:fill-neutral-950 dark:stroke-neutral-800"
                  }
                  strokeWidth={isSelf ? 2 : 1}
                  strokeDasharray={isExternal ? "5 4" : undefined}
                />
                {node.argoApp && (
                  <circle
                    cx={x - BOX_W / 2 + 16}
                    cy={y}
                    r={4.5}
                    className={HEALTH_FILL[health ?? "Unknown"]}
                  />
                )}
                <text
                  x={textX}
                  y={labelY}
                  textAnchor="middle"
                  className={
                    isExternal
                      ? "fill-neutral-400 text-sm italic dark:fill-neutral-500"
                      : isSelf
                        ? "fill-neutral-900 text-[13px] font-medium dark:fill-neutral-100"
                        : "fill-neutral-900 text-sm dark:fill-neutral-100"
                  }
                >
                  {node.label}
                  {isSelf ? " (you are here)" : ""}
                </text>
                {node.subtitle && (
                  <text
                    x={textX}
                    y={y + 15}
                    textAnchor="middle"
                    className={
                      node.href && !isSelf
                        ? "fill-neutral-500 text-[10.5px] group-hover:underline dark:fill-neutral-400"
                        : "fill-neutral-400 text-[10.5px] dark:fill-neutral-500"
                    }
                  >
                    {node.subtitle}
                  </text>
                )}
              </g>
            );

            if (node.href && !isSelf) {
              return (
                <a
                  key={node.id}
                  href={node.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group"
                >
                  {body}
                </a>
              );
            }

            return <g key={node.id}>{body}</g>;
          })}
        </svg>
      </div>
      <p className="mt-3 text-xs text-neutral-400 dark:text-neutral-500">
        Edges are declared in{" "}
        <a
          href="https://github.com/yhsk9200/aporiax-pulse/blob/main/src/lib/topology.ts"
          className="underline"
        >
          topology.ts
        </a>
        ; node health is live from ArgoCD. Green edges were exercised by this page&apos;s own render
        (red = attempted and failed); the rest are declared architecture. Public{" "}
        <span className="font-mono">aporiax.dev</span> nodes open in a new tab; internal services
        have no public ingress.
      </p>
    </Panel>
  );
}
