// Offline Developer, Database, Cloud & Local AI Port Atlas + Firewall Rule Builder

export const PORT_ATLAS = [
  { port: 22, proto: 'TCP', category: 'Infra', service: 'SSH / SFTP', note: 'Never expose password auth publicly; restrict via key/VPN.' },
  { port: 53, proto: 'TCP/UDP', category: 'Infra', service: 'DNS', note: 'UDP queries + TCP zone transfers / Do53.' },
  { port: 80, proto: 'TCP', category: 'Web', service: 'HTTP', note: 'Redirect to 443 in production.' },
  { port: 443, proto: 'TCP/UDP', category: 'Web', service: 'HTTPS / HTTP3 QUIC', note: 'TLS 1.2/1.3 & UDP QUIC.' },
  { port: 1234, proto: 'TCP', category: 'AI', service: 'LM Studio OpenAI Server', note: 'Bind 127.0.0.1 unless authenticated.' },
  { port: 2375, proto: 'TCP', category: 'Infra', service: 'Docker Daemon (Unencrypted)', note: 'CRITICAL RISK if exposed; use TLS 2376 or SSH socket.' },
  { port: 3000, proto: 'TCP', category: 'Dev', service: 'Node / Next.js / Grafana', note: 'Default frontend & Grafana dashboard port.' },
  { port: 3001, proto: 'TCP', category: 'AI', service: 'AnythingLLM Desktop API', note: 'Local RAG workspace developer API.' },
  { port: 3306, proto: 'TCP', category: 'DB', service: 'MySQL / MariaDB', note: 'Bind private subnet only.' },
  { port: 4000, proto: 'TCP', category: 'AI', service: 'LiteLLM / AI Gateway', note: 'OpenAI-compatible proxy gateway.' },
  { port: 4317, proto: 'TCP', category: 'Obs', service: 'OpenTelemetry OTLP gRPC', note: 'OTel collector gRPC receiver.' },
  { port: 4318, proto: 'TCP', category: 'Obs', service: 'OpenTelemetry OTLP HTTP', note: 'OTel collector HTTP receiver.' },
  { port: 5000, proto: 'TCP', category: 'Dev', service: 'Flask / MLflow / Docker Registry', note: 'Conflicts with macOS AirPlay Receiver.' },
  { port: 5173, proto: 'TCP', category: 'Dev', service: 'Vite Dev Server', note: 'Frontend HMR dev server.' },
  { port: 5432, proto: 'TCP', category: 'DB', service: 'PostgreSQL / pgvector', note: 'Primary relational & vector store.' },
  { port: 5672, proto: 'TCP', category: 'Infra', service: 'RabbitMQ AMQP', note: 'Management UI runs on 15672.' },
  { port: 6333, proto: 'TCP', category: 'AI', service: 'Qdrant Vector DB HTTP', note: 'gRPC runs on 6334.' },
  { port: 6379, proto: 'TCP', category: 'DB', service: 'Redis / Valkey', note: 'Enable ACL/requirepass; bind 127.0.0.1.' },
  { port: 7474, proto: 'TCP', category: 'DB', service: 'Neo4j HTTP', note: 'Bolt protocol runs on 7687.' },
  { port: 7860, proto: 'TCP', category: 'AI', service: 'Gradio Web UI', note: 'Default ML demo server port.' },
  { port: 8000, proto: 'TCP', category: 'AI', service: 'FastAPI / Uvicorn / vLLM / Chroma', note: 'Standard Python ASGI & vLLM OpenAI endpoint.' },
  { port: 8080, proto: 'TCP', category: 'Web', service: 'Alt HTTP / llama.cpp server / Traefik', note: 'Common reverse-proxy & llama-server port.' },
  { port: 8123, proto: 'TCP', category: 'DB', service: 'ClickHouse HTTP', note: 'Native TCP runs on 9000.' },
  { port: 8188, proto: 'TCP', category: 'AI', service: 'ComfyUI', note: 'Node-based diffusion workflow UI.' },
  { port: 8501, proto: 'TCP', category: 'AI', service: 'Streamlit', note: 'Data app UI server.' },
  { port: 9000, proto: 'TCP', category: 'Infra', service: 'MinIO S3 API / ClickHouse Native', note: 'MinIO Console runs on 9001.' },
  { port: 9090, proto: 'TCP', category: 'Obs', service: 'Prometheus', note: 'Metrics scraper & TSDB UI.' },
  { port: 9092, proto: 'TCP', category: 'Infra', service: 'Apache Kafka / Redpanda', note: 'Broker client listener.' },
  { port: 9200, proto: 'TCP', category: 'DB', service: 'Elasticsearch / OpenSearch', note: 'Cluster transport runs on 9300.' },
  { port: 11434, proto: 'TCP', category: 'AI', service: 'Ollama API', note: 'Local LLM runner; keep bound to 127.0.0.1.' },
  { port: 19530, proto: 'TCP', category: 'AI', service: 'Milvus Vector DB', note: 'gRPC vector query port.' },
  { port: 27017, proto: 'TCP', category: 'DB', service: 'MongoDB', note: 'Document database.' },
];

export function searchPorts(query) {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return PORT_ATLAS;
  const num = Number(q);
  if (Number.isInteger(num) && String(num) === q) {
    const exact = PORT_ATLAS.filter((p) => p.port === num);
    if (exact.length) return exact;
  }
  return PORT_ATLAS.filter(
    (p) =>
      String(p.port).includes(q) ||
      p.service.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      p.note.toLowerCase().includes(q),
  );
}

export function buildFirewallRules(port, { proto = 'tcp', sourceCidr = '127.0.0.1' } = {}) {
  const p = Math.max(1, Math.min(65535, Number(port) || 8080));
  const pr = String(proto || 'tcp').toLowerCase() === 'udp' ? 'udp' : 'tcp';
  const src = String(sourceCidr || '').trim();
  return {
    port: p,
    proto: pr,
    ufw: src && src !== '0.0.0.0/0'
      ? `sudo ufw allow from ${src} to any port ${p} proto ${pr}`
      : `sudo ufw allow ${p}/${pr}`,
    powershell: `New-NetFirewallRule -DisplayName "Allow-${p}-${pr.toUpperCase()}" -Direction Inbound -Protocol ${pr.toUpperCase()} -LocalPort ${p}${src && src !== '0.0.0.0/0' ? ` -RemoteAddress ${src}` : ''} -Action Allow`,
    inspectWin: `Get-NetTCPConnection -LocalPort ${p} -ErrorAction SilentlyContinue | Select-Object LocalAddress,LocalPort,State,OwningProcess`,
    inspectUnix: `lsof -i ${pr}:${p} -sTCP:LISTEN`,
  };
}
