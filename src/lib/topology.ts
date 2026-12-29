export type NodeKind = "cluster-service" | "control-plane" | "external" | "self";
export type EdgeKind =
  | "ingress"
  | "oidc"
  | "db"
  | "query"
  | "read"
  | "alert"
  | "push"
  | "acme"
  | "track"
  | "s3";

// Data sources pulse itself calls while rendering — edges tagged with one of
// these carry live verified/failed status from that render's DataResult.
export type VerifiedBy = "prometheus" | "k8s-api" | "alertmanager";

export interface TopologyNode {
  id: string;
  label: string;
  subtitle?: string; // public aporiax.dev host or internal/private exposure hint
  href?: string;     // public https:// URL for externally reachable services; omitted for internal-only services
  kind: NodeKind;
  argoApp?: string;  // ArgoCD Application name — binds live health. external/control-plane have none.
  col: number;
  row: number;
}

export interface TopologyEdge {
  from: string;
  to: string;
  kind: EdgeKind;
  labelT?: number; // 0..1 position of the label along a cross-column edge (default 0.5) — used to dodge label collisions in dense regions
  verifiedBy?: VerifiedBy; // set only on edges pulse exercises first-hand during its own render
}

// Layout is a fixed grid (col = left-to-right tier, row = vertical slot within
// the tier) — declared here, not computed. Col 2 holds Ingress-exposed web
// services; Col 3 holds internal-only cluster services and the control plane
// (so internal apps like forecast and MLflow never pretend to have public
// ingress). Grafana/Prometheus/Alertmanager all map to the same Application
// because one kube-prometheus-stack release manages all three; sharing health
// is the honest representation, not a bug.
export const TOPOLOGY_NODES: TopologyNode[] = [
  { id: "internet", label: "Internet", kind: "external", col: 0, row: 2.5 },
  {
    id: "traefik",
    label: "Traefik",
    subtitle: "ingress",
    kind: "cluster-service",
    argoApp: "platform-system-traefik",
    col: 1,
    row: 2.5,
  },
  {
    id: "pulse",
    label: "pulse",
    subtitle: "pulse.aporiax.dev",
    href: "https://pulse.aporiax.dev",
    kind: "self",
    argoApp: "product-pulse-web",
    col: 2,
    row: 0,
  },
  {
    id: "triage",
    label: "triage",
    subtitle: "triage.aporiax.dev",
    href: "https://triage.aporiax.dev",
    kind: "cluster-service",
    argoApp: "product-triage-web",
    col: 2,
    row: 1,
  },
  {
    id: "grafana",
    label: "Grafana",
    subtitle: "grafana.aporiax.dev",
    href: "https://grafana.aporiax.dev",
    kind: "cluster-service",
    argoApp: "platform-monitoring-prometheus",
    col: 2,
    row: 2,
  },
  {
    id: "keycloak",
    label: "Keycloak",
    subtitle: "auth.aporiax.dev",
    href: "https://auth.aporiax.dev",
    kind: "cluster-service",
    argoApp: "platform-iam-keycloak",
    col: 2,
    row: 3,
  },
  {
    id: "profile",
    label: "profile",
    subtitle: "profile.aporiax.dev",
    href: "https://profile.aporiax.dev",
    kind: "cluster-service",
    argoApp: "product-profile-web",
    col: 2,
    row: 4,
  },
  {
    id: "routine",
    label: "routine",
    subtitle: "private web",
    kind: "cluster-service",
    argoApp: "product-routine-web",
    col: 2,
    row: 5,
  },
  {
    id: "k8s-api",
    label: "k8s API",
    subtitle: "control plane",
    kind: "control-plane",
    col: 3,
    row: 0,
  },
  {
    id: "alertmanager",
    label: "Alertmanager",
    subtitle: "internal",
    kind: "cluster-service",
    argoApp: "platform-monitoring-prometheus",
    col: 3,
    row: 1,
  },
  {
    id: "prometheus",
    label: "Prometheus",
    subtitle: "internal · tailnet",
    kind: "cluster-service",
    argoApp: "platform-monitoring-prometheus",
    col: 3,
    row: 2,
  },
  {
    id: "forecast",
    label: "forecast",
    subtitle: "internal · ClusterIP",
    kind: "cluster-service",
    argoApp: "product-forecast-serving",
    col: 3,
    row: 3,
  },
  {
    id: "mlflow",
    label: "MLflow",
    subtitle: "internal · tailnet",
    kind: "cluster-service",
    argoApp: "platform-mlops-mlflow",
    col: 3,
    row: 4,
  },
  {
    id: "postgres",
    label: "PostgreSQL",
    subtitle: "internal",
    kind: "cluster-service",
    argoApp: "platform-db-postgres",
    col: 3,
    row: 5,
  },
  {
    id: "cert-manager",
    label: "cert-manager",
    subtitle: "internal",
    kind: "cluster-service",
    argoApp: "platform-system-cert-manager",
    col: 3,
    row: 6,
  },
  { id: "telegram", label: "Telegram", kind: "external", col: 4, row: 1 },
  { id: "minio", label: "MinIO (NAS)", subtitle: "tailnet", kind: "external", col: 4, row: 4 },
  { id: "letsencrypt", label: "Let's Encrypt", kind: "external", col: 4, row: 6 },
];

export const TOPOLOGY_EDGES: TopologyEdge[] = [
  { from: "internet", to: "traefik", kind: "ingress" },
  { from: "traefik", to: "pulse", kind: "ingress", labelT: 0.65 },
  { from: "traefik", to: "triage", kind: "ingress", labelT: 0.65 },
  { from: "traefik", to: "grafana", kind: "ingress", labelT: 0.65 },
  { from: "traefik", to: "keycloak", kind: "ingress", labelT: 0.65 },
  { from: "traefik", to: "profile", kind: "ingress", labelT: 0.65 },
  { from: "traefik", to: "routine", kind: "ingress", labelT: 0.65 },
  { from: "pulse", to: "k8s-api", kind: "read", labelT: 0.25, verifiedBy: "k8s-api" },
  { from: "pulse", to: "alertmanager", kind: "query", labelT: 0.72, verifiedBy: "alertmanager" },
  { from: "pulse", to: "prometheus", kind: "query", labelT: 0.82, verifiedBy: "prometheus" },
  { from: "triage", to: "k8s-api", kind: "read", labelT: 0.78 },
  { from: "triage", to: "alertmanager", kind: "query", labelT: 0.25 },
  { from: "triage", to: "prometheus", kind: "query", labelT: 0.3 },
  { from: "grafana", to: "prometheus", kind: "query" },
  { from: "grafana", to: "keycloak", kind: "oidc" },
  { from: "keycloak", to: "postgres", kind: "db" },
  { from: "prometheus", to: "alertmanager", kind: "alert" },
  { from: "forecast", to: "prometheus", kind: "query" },
  { from: "forecast", to: "mlflow", kind: "track" },
  { from: "mlflow", to: "postgres", kind: "db" },
  { from: "alertmanager", to: "telegram", kind: "push" },
  { from: "mlflow", to: "minio", kind: "s3" },
  { from: "cert-manager", to: "letsencrypt", kind: "acme" },
];
