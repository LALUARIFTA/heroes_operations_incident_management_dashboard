export function getDefaultState() {
  return {
    workspace: { name: 'Heroes Retail', tier: 'Business' },
    notifications: [
      { id: 'n1', title: 'High Severity: Meridian Freight delays', time: '4m ago', unread: true, target: 'incidents' },
      { id: 'n2', title: 'Approval needed: Q4 Carrier Rate Override', time: '22m ago', unread: true, target: 'approvals' },
      { id: 'n3', title: 'Atlas AI auto-resolved Gmail sync paused', time: '1h ago', unread: false, target: 'agents' },
      { id: 'n4', title: 'Weekly SLA Report (3h 10m median) ready', time: '3h ago', unread: false, target: 'insights' }
    ],
    incidents: [
      { id: 'INC-208', title: 'Meridian Freight delays', desc: 'Late shipments across 3 customers', severity: 'High', status: 'Open', human: 'Maya', agent: 'Atlas', impact: '12 shipments · $186k in transit', started: 'Today 09:24', week: 'W8', rootCause: 'Carrier API' },
      { id: 'INC-209', title: 'Vertex Labs ticket spike', desc: '23 tickets after the 2.4 release', severity: 'High', status: 'Open', human: 'Daniel', agent: 'Mia', impact: '23 tickets · 1 VIP account', started: 'Today 09:20', week: 'W8', rootCause: 'Release Bug' },
      { id: 'INC-207', title: 'Shopify payout sync is slow', desc: 'Matching runs 3 times slower than usual', severity: 'Medium', status: 'Monitoring', human: 'Sarah', agent: 'Ledger', impact: '480 payouts · no money at risk', started: 'Today 07:55', week: 'W8', rootCause: 'Third-Party Sync' },
      { id: 'INC-206', title: 'Carrier API timeouts', desc: 'Meridian tracking API timing out', severity: 'Medium', status: 'Monitoring', human: 'Ben', agent: 'Atlas', impact: '38 ETAs delayed · retrying', started: 'Today 08:05', week: 'W7', rootCause: 'Carrier API' },
      { id: 'INC-205', title: 'Gmail sync paused', desc: 'Token expired during a rotation', severity: 'Low', status: 'Resolved', human: 'Ben', agent: 'Mia', impact: '6 minutes of delay', started: 'Today 06:40', week: 'W7', rootCause: 'Auth Token' },
      { id: 'INC-204', title: 'Duplicate refund attempts', desc: 'Caught before any money moved', severity: 'Low', status: 'Resolved', human: 'Daniel', agent: 'Mia', impact: '3 refunds blocked', started: 'Fri 14:12', week: 'W7', rootCause: 'Payment Gateway' },
      { id: 'INC-203', title: 'Stock count mismatch at Reno', desc: 'Cycle count and system disagreed on 3 SKUs', severity: 'Medium', status: 'Resolved', human: 'Grace', agent: 'Atlas', impact: '3 SKUs corrected', started: 'Thu 16:20', week: 'W6', rootCause: 'Inventory Sync' },
      { id: 'INC-202', title: 'Wrong tax on 4 invoices', desc: 'Rate table out of date for Oregon', severity: 'Medium', status: 'Resolved', human: 'Claire', agent: 'Ledger', impact: '4 invoices reissued', started: 'Thu 15:05', week: 'W6', rootCause: 'Tax Engine' },
      { id: 'INC-201', title: 'Webinar lead import failed', desc: 'CSV columns changed upstream', severity: 'Low', status: 'Resolved', human: 'Marcus', agent: 'Nova', impact: '61 leads · all imported', started: 'Thu 10:30', week: 'W5', rootCause: 'Data Pipeline' },
      { id: 'INC-200', title: 'Label printer offline at Reno', desc: 'Labels printed late for 2 hours', severity: 'Low', status: 'Resolved', human: 'Grace', agent: 'Atlas', impact: '14 labels reprinted', started: 'Wed 07:15', week: 'W5', rootCause: 'Hardware' },
      { id: 'INC-199', title: 'Stripe webhook retry backlog', desc: 'Elevated latency on EU checkout webhooks', severity: 'Medium', status: 'Resolved', human: 'Sarah', agent: 'Ledger', impact: '19 orders delayed 4m', started: 'Tue 18:40', week: 'W4', rootCause: 'Payment Gateway' },
      { id: 'INC-198', title: 'EDI 856 ASN parse error', desc: 'Malformed pallet ID from Dallas hub', severity: 'High', status: 'Resolved', human: 'Maya', agent: 'Atlas', impact: '6 pallets re-queued', started: 'Tue 11:12', week: 'W4', rootCause: 'Carrier API' },
      { id: 'INC-197', title: 'POS terminal batch close lag', desc: 'Store #14 nightly settlement delayed', severity: 'Low', status: 'Resolved', human: 'Claire', agent: 'Ledger', impact: '1 store · settled on time', started: 'Mon 22:05', week: 'W3', rootCause: 'Third-Party Sync' },
      { id: 'INC-196', title: 'Returns portal QR generation', desc: 'Intermittent 502 from label microservice', severity: 'Medium', status: 'Resolved', human: 'Daniel', agent: 'Mia', impact: '11 customers retried', started: 'Mon 13:45', week: 'W3', rootCause: 'Release Bug' },
      { id: 'INC-195', title: 'Warehouse Wi-Fi AP drop', desc: 'Aisle 7 handheld scanners reconnected', severity: 'Low', status: 'Resolved', human: 'Grace', agent: 'Atlas', impact: '8 minutes · 0 lost scans', started: 'Last Fri 16:10', week: 'W2', rootCause: 'Hardware' },
      { id: 'INC-194', title: 'B2B catalog price sync drift', desc: 'Tier-2 wholesale discount cached stale', severity: 'High', status: 'Resolved', human: 'Marcus', agent: 'Nova', impact: '5 quotes adjusted', started: 'Last Thu 09:50', week: 'W2', rootCause: 'Inventory Sync' },
      { id: 'INC-193', title: 'SMS delivery status lag', desc: 'Twilio callback queue backed up', severity: 'Low', status: 'Resolved', human: 'Ben', agent: 'Mia', impact: '140 notifications delayed', started: 'Last Wed 14:20', week: 'W1', rootCause: 'Third-Party Sync' },
      { id: 'INC-192', title: 'Customs manifest PDF timeout', desc: 'Large SKU bundle exceeded render limit', severity: 'Medium', status: 'Resolved', human: 'Maya', agent: 'Atlas', impact: '2 intl shipments cleared', started: 'Last Tue 08:30', week: 'W1', rootCause: 'Data Pipeline' }
    ],
    approvals: [
      { id: 'APR-412', title: 'Q4 Carrier Rate Override — Meridian', category: 'Logistics', requester: 'Maya', amount: '$14,200', status: 'Pending', submitted: 'Today 09:10', notes: 'Expedited air freight for 3 VIP orders affected by INC-208.' },
      { id: 'APR-411', title: 'VIP Credit Memo — Vertex Labs', category: 'Finance', requester: 'Daniel', amount: '$4,850', status: 'Pending', submitted: 'Today 08:45', notes: 'SLA credit for ticket spike after v2.4 rollout.' },
      { id: 'APR-410', title: 'Reno Warehouse Emergency Restock', category: 'Inventory', requester: 'Grace', amount: '$28,900', status: 'Pending', submitted: 'Today 07:30', notes: 'Safety stock buffer for top 12 holiday SKUs.' },
      { id: 'APR-409', title: 'Ledger AI Autonomous Refund Limit', category: 'Security', requester: 'Sarah', amount: '$2,500/tx', status: 'Pending', submitted: 'Yesterday 17:20', notes: 'Raise auto-approve threshold from $1,000 to $2,500.' },
      { id: 'APR-408', title: 'Oregon Tax Table Patch Deployment', category: 'Compliance', requester: 'Claire', amount: '$0', status: 'Pending', submitted: 'Yesterday 15:40', notes: 'Production deploy for updated Q4 state tax rates.' },
      { id: 'APR-407', title: 'Additional Twilio SMS Throughput', category: 'Infrastructure', requester: 'Ben', amount: '$1,200/mo', status: 'Pending', submitted: 'Yesterday 11:15', notes: 'Prevent notification queue lag during flash sales.' },
      { id: 'APR-406', title: 'Dallas Hub Barcode Scanner Batch', category: 'Inventory', requester: 'Grace', amount: '$6,400', status: 'Approved', submitted: '2 days ago', notes: '16 replacement Zebra handheld units.' },
      { id: 'APR-405', title: 'Shopify Plus Webhook Concurrency', category: 'Infrastructure', requester: 'Marcus', amount: '$850/mo', status: 'Approved', submitted: '3 days ago', notes: 'Double worker pool for payout reconciliation.' }
    ],
    tasks: [
      { id: 'TSK-901', title: 'Audit Meridian Freight SLA penalties', assignee: 'Maya', priority: 'High', status: 'In Progress', due: 'Today 17:00', module: 'Logistics' },
      { id: 'TSK-902', title: 'Patch v2.4 checkout validation hotfix', assignee: 'Daniel', priority: 'High', status: 'In Progress', due: 'Today 14:00', module: 'Engineering' },
      { id: 'TSK-903', title: 'Reconcile 480 Shopify payout batches', assignee: 'Sarah', priority: 'Medium', status: 'Todo', due: 'Tomorrow', module: 'Finance' },
      { id: 'TSK-904', title: 'Rotate OAuth tokens for Gmail & Slack', assignee: 'Ben', priority: 'Medium', status: 'Done', due: 'Today 10:00', module: 'Security' },
      { id: 'TSK-905', title: 'Calibrate Reno warehouse cycle count', assignee: 'Grace', priority: 'Low', status: 'Done', due: 'Yesterday', module: 'Operations' },
      { id: 'TSK-906', title: 'Verify Oregon tax invoice reissues', assignee: 'Claire', priority: 'Medium', status: 'Done', due: 'Yesterday', module: 'Finance' },
      { id: 'TSK-907', title: 'Update webinar CSV schema mapper', assignee: 'Marcus', priority: 'Low', status: 'Todo', due: 'Fri 12:00', module: 'Growth' }
    ],
    agents: [
      { id: 'AGT-01', name: 'Atlas', role: 'Logistics & Carrier Triage', status: 'Active', resolved: 142, accuracy: '99.2%', latency: '1.2s' },
      { id: 'AGT-02', name: 'Mia', role: 'Customer & Ticket Escalation', status: 'Active', resolved: 118, accuracy: '98.7%', latency: '0.9s' },
      { id: 'AGT-03', name: 'Ledger', role: 'Payouts, Tax & Refund Guard', status: 'Active', resolved: 96, accuracy: '99.8%', latency: '1.5s' },
      { id: 'AGT-04', name: 'Nova', role: 'CRM & Data Pipeline Ops', status: 'Active', resolved: 74, accuracy: '97.9%', latency: '1.1s' },
      { id: 'AGT-05', name: 'Sentinel', role: 'Auth & Security Compliance', status: 'Active', resolved: 63, accuracy: '99.9%', latency: '0.6s' },
      { id: 'AGT-06', name: 'Pulse', role: 'Store Hardware & POS Monitor', status: 'Paused', resolved: 41, accuracy: '96.5%', latency: '2.1s' }
    ],
    operations: [
      { id: 'OPS-101', hub: 'Reno Fulfillment Hub', region: 'US-West', throughput: '4,820 orders/d', sla: '99.4%', status: 'Healthy', manager: 'Grace' },
      { id: 'OPS-102', hub: 'Dallas Distribution Center', region: 'US-Central', throughput: '6,150 orders/d', sla: '98.9%', status: 'Healthy', manager: 'Maya' },
      { id: 'OPS-103', hub: 'Newark East Coast Hub', region: 'US-East', throughput: '5,410 orders/d', sla: '96.2%', status: 'Degraded', manager: 'Daniel' },
      { id: 'OPS-104', hub: 'Chicago Retail Cross-Dock', region: 'US-Midwest', throughput: '3,290 orders/d', sla: '99.7%', status: 'Healthy', manager: 'Ben' },
      { id: 'OPS-105', hub: 'Seattle Express Depot', region: 'US-NW', throughput: '2,180 orders/d', sla: '99.1%', status: 'Healthy', manager: 'Claire' },
      { id: 'OPS-106', hub: 'Atlanta Returns Facility', region: 'US-South', throughput: '1,940 returns/d', sla: '97.8%', status: 'Monitoring', manager: 'Sarah' }
    ],
    workflows: [
      { id: 'WFL-01', name: 'Auto-Retry Carrier Tracking API', trigger: 'HTTP 504 Timeout', runs: 1420, successRate: '99.1%', status: 'Active', owner: 'Atlas' },
      { id: 'WFL-02', name: 'Duplicate Refund Fraud Blocker', trigger: 'Stripe Refund Event', runs: 860, successRate: '100%', status: 'Active', owner: 'Ledger' },
      { id: 'WFL-03', name: 'VIP Ticket Spike Escalation', trigger: '>10 Tickets / 15m', runs: 215, successRate: '98.6%', status: 'Active', owner: 'Mia' },
      { id: 'WFL-04', name: 'OAuth Token Pre-Expiry Rotation', trigger: 'Cron (Every 6h)', runs: 3120, successRate: '99.8%', status: 'Active', owner: 'Sentinel' },
      { id: 'WFL-05', name: 'Reno Printer Watchdog Reboot', trigger: 'Spooler Offline >5m', runs: 94, successRate: '94.7%', status: 'Paused', owner: 'Pulse' }
    ],
    controls: [
      { id: 'CTL-01', policy: 'SOC 2 Type II Audit Logging', category: 'Compliance', enforcement: 'Strict', coverage: '100%', status: 'Compliant', updated: '2 days ago' },
      { id: 'CTL-02', policy: 'AI Agent Autonomous Spend Cap', category: 'Finance', enforcement: 'Strict', coverage: '100%', status: 'Compliant', updated: 'Today' },
      { id: 'CTL-03', policy: 'Zero-Trust Webhook Signatures', category: 'Security', enforcement: 'Strict', coverage: '98%', status: 'Review', updated: '5 days ago' },
      { id: 'CTL-04', policy: 'PII Masking in Support Logs', category: 'Privacy', enforcement: 'Strict', coverage: '100%', status: 'Compliant', updated: '1 week ago' },
      { id: 'CTL-05', policy: 'Multi-Region Disaster Failover', category: 'Resilience', enforcement: 'Advisory', coverage: '92%', status: 'Review', updated: '3 days ago' }
    ],
    runbooks: [
      { id: 'RBK-01', title: 'Meridian Freight Delay Escalation Playbook', category: 'Logistics', author: 'Maya', updated: 'Today', views: 318, summary: 'Steps to reroute affected VIP shipments and notify account managers.' },
      { id: 'RBK-02', title: 'Shopify Payout Sync Recovery Guide', category: 'Finance', author: 'Sarah', updated: 'Yesterday', views: 245, summary: 'How to flush stalled reconciliation queues without duplicating ledger entries.' },
      { id: 'RBK-03', title: 'Post-Release Ticket Spike Triage', category: 'Engineering', author: 'Daniel', updated: '3 days ago', views: 412, summary: 'Feature flag rollback checklist and VIP customer communication template.' },
      { id: 'RBK-04', title: 'Reno Warehouse Printer & Scanner Reset', category: 'Hardware', author: 'Grace', updated: '1 week ago', views: 189, summary: 'Local network spooler restart and Zebra handheld re-pairing protocol.' }
    ],
    apiKeys: [
      { id: 'KEY-01', name: 'Production ERP Sync', prefix: 'demo_98a4...f21c', scope: 'Read / Write', status: 'Active', created: 'Oct 12, 2026' },
      { id: 'KEY-02', name: 'Heroes AI Webhook Relay', prefix: 'demo_44b1...8e09', scope: 'Read Only', status: 'Active', created: 'Nov 03, 2026' },
      { id: 'KEY-03', name: 'Staging Sandbox Runner', prefix: 'demo_71c2...3a11', scope: 'Full Access', status: 'Revoked', created: 'Sep 18, 2026' }
    ],
    settings: {
      orgName: 'Heroes Retail',
      slaHigh: '4h 00m',
      slaMedium: '12h 00m',
      autoAssignAI: true
    }
  };
}
