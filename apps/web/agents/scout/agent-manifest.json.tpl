{
  "brand": "OpenRoles Scout",
  "networks": [
    {
      "name": "{{NETWORK}}",
      "front_man": "{{FRONT_AGENT}}",
      "hocon": "./{{NETWORK}}.network.json",
      "description": "Ask every company's own careers agent at once, compare the roles and apply on the company's own page.",
      "tags": [
        "agentified-website",
        "careers",
        "openroles",
        "caller"
      ],
      "sample_queries": "{{SAMPLE_QUERIES}}"
    }
  ],
  "llm_router": "{{LLM_ROUTER}}",
  "allowed_peers": "{{ALLOWED_PEERS}}",
  "peer_policy": {
    "mode": "closed",
    "deny_origins": [],
    "note": "Calls only the company sites in allowed_peers, after the visitor agrees on a card for each, plus page-local actions."
  },
  "agent_mcp": {
    "protocol": "nsdeploy-agent-mcp/v1",
    "network": "{{NETWORK}}",
    "front_man": "{{FRONT_AGENT}}",
    "available": false,
    "reason": "The agent network is a static bundle; it publishes no MCP facade."
  },
  "theme": {
    "primary": "{{ACCENT}}"
  },
  "linking": {
    "protocol": "nsdeploy-link/v1",
    "exports": [
      {
        "network": "{{NETWORK}}",
        "front_man": "{{FRONT_AGENT}}",
        "aliases": [
          "{{NETWORK}}",
          "{{FRONT_AGENT}}"
        ],
        "url": "{{NETWORK}}"
      }
    ],
    "imports": [],
    "link_updates": {
      "mode": "browser-local"
    }
  },
  "deployment": {
    "mode": "static",
    "self_contained_runtime": true,
    "browser_mock": false,
    "direct_byok": true,
    "direct_mcp_requires_cors": true,
    "public_mcp_facade": false
  },
  "actions": {
    "version": 1,
    "module": "./agent/site-actions.js",
    "bridge": "./bridge/action-bridge.html",
    "agentTools": [
      "get_profile_shareable",
      "get_companies",
      "render_comparison",
      "save_shortlist"
    ]
  }
}
